import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, runTransaction, serverTimestamp, collection, addDoc, DocumentSnapshot, DocumentData } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { validateSchema, validateFirestoreId, validateString } from '@/utils/validation';
import { logger } from '@/utils/logger';

interface TicketData {
  code?: string;
  eventId?: string;
  organizerUid?: string;
  status?: string;
  checkedIn?: boolean;
  checkedInAt?: unknown;
  checkedInBy?: string;
  quantity?: number;
  buyerName?: string;
  buyerEmail?: string;
  ticketType?: string;
  userUid?: string;
}

async function handleValidateTicket(request: NextRequest) {
  // Declarar no escopo da função para uso no catch
  let ticketDoc: DocumentSnapshot<DocumentData> | null = null;
  let ticketData: TicketData | null = null;
  let ticketDocId: string | null = null;
  let ticketCodeToUse: string | null = null;
  let finalTicketId: string | null = null; // ID final do documento para usar na transação
  
  try {
    const body = await request.json();
    logger.info('Requisição de validação recebida', 'API', { body: { ...body, ticketCode: body.ticketCode?.substring(0, 20), ticketId: body.ticketId?.substring(0, 20) } });
    
    // Aceita tanto ticketCode quanto ticketId (do QR Code)
    const { ticketCode, ticketId, organizerUid, eventId } = body;
    
    // Se ticketId foi fornecido (do QR Code), buscar o ticket diretamente
    if (ticketId) {
      // ticketId é o ID do documento no Firestore
      const trimmedTicketId = ticketId.trim();
      if (!trimmedTicketId) {
        return NextResponse.json(
          { error: 'ticketId inválido' },
          { status: 400 }
        );
      }
      ticketDocId = trimmedTicketId;
      logger.info('TicketId fornecido', 'API', { ticketId: trimmedTicketId, length: trimmedTicketId.length });
    } else if (ticketCode) {
      const trimmedCode = ticketCode.trim();
      if (!trimmedCode) {
        return NextResponse.json(
          { error: 'ticketCode inválido' },
          { status: 400 }
        );
      }
      ticketCodeToUse = trimmedCode;
      logger.info('TicketCode fornecido', 'API', { ticketCode: trimmedCode, length: trimmedCode.length });
    } else {
      logger.warn('Nenhum ticketCode ou ticketId fornecido', 'API');
      return NextResponse.json(
        { error: 'ticketCode ou ticketId é obrigatório' },
        { status: 400 }
      );
    }

    // Validação robusta (ticketCode ou ticketId é opcional agora)
    // Para ticketId, aceitar UUIDs com hífens (formato Firestore)
    const validation = validateSchema(body, {
      ticketCode: (v) => v ? validateString(v, 1, 100) : { valid: true, errors: [], sanitized: v },
      ticketId: (v) => {
        if (!v) return { valid: true, errors: [], sanitized: v };
        // Aceitar UUIDs e IDs do Firestore (podem ter hífens)
        if (typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128) {
          return { valid: true, errors: [], sanitized: v.trim() };
        }
        return { valid: false, errors: ['ID inválido'], sanitized: undefined };
      },
      organizerUid: (v) => validateFirestoreId(v),
      eventId: (v) => v ? validateFirestoreId(v) : { valid: true, errors: [], sanitized: v },
    });

    if (!validation.valid) {
      logger.warn('Validação falhou em validate-ticket', 'API', { errors: validation.errors, body });
      return NextResponse.json(
        { error: 'Dados inválidos', details: validation.errors },
        { status: 400 }
      );
    }

    const sanitized = validation.sanitized! as {
      ticketCode?: string;
      ticketId?: string;
      organizerUid: string;
      eventId?: string;
    };

    // Buscar ticket pelo ID (se fornecido) ou pelo código
    if (ticketDocId) {
      // Primeiro tentar buscar pelo ID do documento
      logger.info('Buscando ticket por ID do documento', 'API', { 
        ticketId: ticketDocId, 
        ticketIdLength: ticketDocId.length,
        organizerUid: sanitized.organizerUid 
      });
      
      try {
        const ticketRef = doc(db, 'tickets', ticketDocId);
        const ticketSnap = await getDoc(ticketRef);
        
        if (ticketSnap.exists()) {
          finalTicketId = ticketSnap.id;
          ticketData = ticketSnap.data();
          ticketDoc = { id: ticketSnap.id, data: () => ticketSnap.data() };
          logger.info('Ticket encontrado por ID do documento', 'API', { 
            ticketId: finalTicketId, 
            searchedId: ticketDocId,
            eventId: ticketData.eventId,
            organizerUid: ticketData.organizerUid,
            status: ticketData.status,
            checkedIn: ticketData.checkedIn,
            code: ticketData.code
          });
        } else {
          // Se não encontrou pelo ID, tentar buscar pelo código (QR Code usa ticket.code)
          logger.info('Ticket não encontrado por ID, tentando buscar pelo código', 'API', { 
            ticketId: ticketDocId
          });
          const { query, collection: col, where, getDocs } = await import('firebase/firestore');
          const fallbackQuery = await getDocs(query(col(db, 'tickets'), where('code', '==', ticketDocId)));
          
          if (!fallbackQuery.empty) {
            logger.info('Ticket encontrado pelo código (fallback do ID)', 'API', { 
              searchedAsId: ticketDocId,
              foundAsCode: true
            });
            ticketDoc = fallbackQuery.docs[0];
            finalTicketId = ticketDoc.id;
            ticketData = ticketDoc.data();
          } else {
            logger.warn('Ticket não encontrado nem por ID nem por código', 'API', { 
              ticketId: ticketDocId
            });
            ticketDoc = null;
            ticketData = null;
            finalTicketId = null;
          }
        }
      } catch (searchError: unknown) {
        logger.error('Erro ao buscar ticket por ID', searchError as Error, 'API', { ticketId: ticketDocId });
        // Em caso de erro, tentar buscar pelo código
        try {
          logger.info('Tentando buscar pelo código após erro no ID', 'API', { ticketId: ticketDocId });
          const { query, collection: col, where, getDocs } = await import('firebase/firestore');
          const fallbackQuery = await getDocs(query(col(db, 'tickets'), where('code', '==', ticketDocId)));
          
          if (!fallbackQuery.empty) {
            ticketDoc = fallbackQuery.docs[0];
            finalTicketId = ticketDoc.id;
            ticketData = ticketDoc.data();
            logger.info('Ticket encontrado pelo código após erro', 'API');
          } else {
            ticketDoc = null;
            ticketData = null;
            finalTicketId = null;
          }
        } catch (fallbackError) {
          logger.error('Erro também no fallback por código', fallbackError as Error, 'API');
          ticketDoc = null;
          ticketData = null;
          finalTicketId = null;
        }
      }
    } else if (ticketCodeToUse) {
      // Buscar pelo código - garantir que está limpo e sem espaços
      // Normalizar para minúsculas para comparação (UUIDs podem ser case-insensitive na busca)
      const cleanCode = ticketCodeToUse.trim().toLowerCase();
      logger.info('Buscando ticket por código', 'API', { 
        ticketCode: cleanCode, 
        originalCode: ticketCodeToUse,
        originalLength: ticketCodeToUse.length,
        cleanedLength: cleanCode.length,
        organizerUid: sanitized.organizerUid 
      });
      
      try {
        const { query, collection: col, where, getDocs } = await import('firebase/firestore');
        
        const originalCode = ticketCodeToUse.trim();
        
        // Primeiro tentar busca exata (case-sensitive) com o código original
        let ticketsQuery = await getDocs(query(col(db, 'tickets'), where('code', '==', originalCode)));
        
        // Se não encontrou, tentar com minúsculas
        if (ticketsQuery.empty && cleanCode !== originalCode) {
          logger.info('Tentando busca com código em minúsculas', 'API', { 
            original: originalCode, 
            lowercase: cleanCode 
          });
          ticketsQuery = await getDocs(query(col(db, 'tickets'), where('code', '==', cleanCode)));
        }
        
        // Se ainda não encontrou, tentar com maiúsculas
        if (ticketsQuery.empty) {
          const upperCode = originalCode.toUpperCase();
          if (upperCode !== originalCode && upperCode !== cleanCode) {
            logger.info('Tentando busca com código em maiúsculas', 'API', { 
              original: originalCode, 
              uppercase: upperCode 
            });
            ticketsQuery = await getDocs(query(col(db, 'tickets'), where('code', '==', upperCode)));
          }
        }

        if (ticketsQuery.empty) {
          logger.warn('Ticket não encontrado por código', 'API', { 
            ticketCode: cleanCode,
            originalCode: ticketCodeToUse.trim(),
            searchedCode: cleanCode,
            codeLength: cleanCode.length
          });
          ticketDoc = null;
          ticketData = null;
          finalTicketId = null;
        } else {
          ticketDoc = ticketsQuery.docs[0];
          finalTicketId = ticketDoc.id;
          ticketData = ticketDoc.data();
          logger.info('Ticket encontrado por código', 'API', { 
            ticketId: finalTicketId,
            ticketCode: cleanCode,
            originalCode: ticketCodeToUse.trim(),
            storedCode: ticketData.code, // Verificar se o código armazenado corresponde
            codeMatch: ticketData.code === ticketCodeToUse.trim() || ticketData.code?.toLowerCase() === cleanCode,
            eventId: ticketData.eventId,
            organizerUid: ticketData.organizerUid,
            status: ticketData.status,
            checkedIn: ticketData.checkedIn
          });
        }
      } catch (searchError: unknown) {
        logger.error('Erro ao buscar ticket por código', searchError as Error, 'API', { ticketCode: cleanCode });
        ticketDoc = null;
        ticketData = null;
        finalTicketId = null;
      }
    }

    // Se não encontrou o ticket
    if (!ticketDoc || !ticketData) {
      const ipAddress = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
      try {
        await addDoc(collection(db, 'validationAttempts'), {
          ticketCode: ticketCodeToUse || ticketDocId || 'unknown',
          organizerUid: sanitized.organizerUid,
          eventId: sanitized.eventId || null,
          status: 'failed',
          errorCode: 'NOT_FOUND',
          ipAddress,
          timestamp: serverTimestamp(),
        });
        logger.warn('Tentativa de validação com código inválido', 'API', { ticketCode: ticketCodeToUse, ticketId: ticketDocId, organizerUid: sanitized.organizerUid });
      } catch (auditError) {
        logger.error('Erro ao registrar tentativa inválida', auditError as Error, 'API');
      }

      return NextResponse.json(
        { error: 'Ticket não encontrado', code: 'NOT_FOUND', status: 'error' },
        { status: 404 }
      );
    }

    // Verificar se o ticket pertence ao organizador
    logger.info('Verificando permissões do ticket', 'API', { 
      ticketOrganizerUid: ticketData.organizerUid, 
      requestOrganizerUid: sanitized.organizerUid,
      match: ticketData.organizerUid === sanitized.organizerUid
    });
    
    if (ticketData.organizerUid !== sanitized.organizerUid) {
      // Registrar tentativa não autorizada
      const ipAddress = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
      logger.warn('Tentativa de validação não autorizada - organizador não corresponde', 'API', { 
        ticketCode: ticketCodeToUse || ticketDocId, 
        ticketOrganizerUid: ticketData.organizerUid,
        requestOrganizerUid: sanitized.organizerUid 
      });
      try {
        await addDoc(collection(db, 'validationAttempts'), {
          ticketCode: ticketCodeToUse || ticketDocId || 'unknown',
          organizerUid: sanitized.organizerUid,
          eventId: ticketData.eventId,
          status: 'failed',
          errorCode: 'UNAUTHORIZED',
          ipAddress,
          timestamp: serverTimestamp(),
        });
      } catch (auditError) {
        logger.error('Erro ao registrar tentativa não autorizada', auditError as Error, 'API');
      }

      return NextResponse.json(
        { error: 'Ticket não pertence a este organizador', code: 'UNAUTHORIZED', status: 'error' },
        { status: 403 }
      );
    }

    // Verificar se o evento corresponde (se fornecido)
    if (sanitized.eventId && ticketData.eventId !== sanitized.eventId) {
      // Registrar tentativa de evento errado
      const ipAddress = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
      try {
        await addDoc(collection(db, 'validationAttempts'), {
          ticketCode: sanitized.ticketCode,
          organizerUid: sanitized.organizerUid,
          eventId: sanitized.eventId,
          status: 'failed',
          errorCode: 'WRONG_EVENT',
          ipAddress,
          timestamp: serverTimestamp(),
        });
        logger.warn('Tentativa de validação com evento errado', 'API', { ticketCode: sanitized.ticketCode, eventId: sanitized.eventId });
      } catch (auditError) {
        logger.error('Erro ao registrar tentativa de evento errado', auditError as Error, 'API');
      }

      return NextResponse.json(
        { error: 'Ticket não pertence a este evento', code: 'WRONG_EVENT' },
        { status: 403 }
      );
    }

    // Registrar tentativa de validação (para auditoria)
    const ipAddress = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    
    // Verificar se já foi validado
    if (ticketData.status === 'validado' || ticketData.checkedIn) {
      // Registrar tentativa de uso duplicado
      try {
        await addDoc(collection(db, 'validationAttempts'), {
          ticketCode: sanitized.ticketCode,
          organizerUid: sanitized.organizerUid,
          eventId: ticketData.eventId,
          status: 'failed',
          errorCode: 'ALREADY_CHECKED_IN',
          ipAddress,
          timestamp: serverTimestamp(),
        });
        logger.warn('Tentativa de validação duplicada', 'API', { ticketCode: sanitized.ticketCode });
      } catch (auditError) {
        logger.error('Erro ao registrar tentativa duplicada', auditError as Error, 'API');
      }

      return NextResponse.json(
        { 
          error: 'Ticket já foi validado', 
          code: 'ALREADY_CHECKED_IN',
          checkedInAt: ticketData.checkedInAt,
          checkedInBy: ticketData.checkedInBy
        },
        { status: 409 }
      );
    }

    // Validar ticket usando transação ATÔMICA para evitar validação duplicada
    if (!finalTicketId) {
      return NextResponse.json(
        { error: 'Ticket não encontrado', code: 'NOT_FOUND', status: 'error' },
        { status: 404 }
      );
    }

    // Garantir que finalTicketId não é null para TypeScript
    const validatedTicketId = finalTicketId;

    const result = await runTransaction(db, async (trx) => {
      const ticketRef = doc(db, 'tickets', validatedTicketId);
      const ticketSnap = await trx.get(ticketRef);

      // CHECK 1: O Bilhete Existe?
      if (!ticketSnap.exists()) {
        throw new Error('BILHETE_INVÁLIDO');
      }

      const currentData = ticketSnap.data();

      // CHECK 2: É deste evento? (se eventId foi fornecido)
      if (sanitized.eventId && currentData.eventId !== sanitized.eventId) {
        throw new Error('BILHETE_DE_OUTRO_EVENTO');
      }

      // CHECK 3 (O MAIS IMPORTANTE): Já foi usado? (Race Condition)
      if (currentData.status === 'validado' || currentData.checkedIn) {
        throw new Error('ALREADY_CHECKED_IN');
      }

      // SUCESSO! Marcar como validado dentro da transação
      trx.update(ticketRef, {
        status: 'validado',
        checkedIn: true,
        checkedInAt: serverTimestamp(),
        checkedInBy: sanitized.organizerUid,
      });

      // Retornar dados para o app do staff
      return {
        ticketId: validatedTicketId,
        ticketCode: currentData.code || ticketCodeToUse,
        eventId: currentData.eventId,
        quantity: currentData.quantity || 1,
        buyerName: currentData.buyerName || 'Não informado',
        buyerEmail: currentData.buyerEmail || '',
        ticketType: currentData.ticketType || 'Pista',
      };
    });

    // Registrar tentativa de validação bem-sucedida (auditoria)
    try {
      const ipAddress = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
      await addDoc(collection(db, 'validationAttempts'), {
        ticketCode: result.ticketCode || ticketCodeToUse || ticketDocId || 'unknown',
        organizerUid: sanitized.organizerUid,
        eventId: result.eventId,
        status: 'success',
        errorCode: null,
        ipAddress,
        timestamp: serverTimestamp(),
      });
      logger.info('Ticket validado com sucesso', 'API', { ticketCode: result.ticketCode, ticketId: result.ticketId, eventId: result.eventId });
    } catch (auditError) {
      logger.error('Erro ao registrar auditoria', auditError as Error, 'API');
      // Não falhar a validação se a auditoria falhar
    }

    return NextResponse.json({
      success: true,
      status: 'success',
      message: 'Ticket validado com sucesso!',
      ticket: result,
    });
  } catch (error: unknown) {
    const err = error as Error;
    logger.error('Erro ao validar ticket', err, 'API');
    
    if (err.message === 'ALREADY_CHECKED_IN') {
      // Buscar dados do ticket já validado para mostrar quando foi usado
      let checkedInInfo: { checkedInAt?: unknown; checkedInBy?: string } = {};
      try {
        if (finalTicketId) {
          const ticketRef = doc(db, 'tickets', finalTicketId!);
          const ticketSnap = await getDoc(ticketRef);
          if (ticketSnap.exists()) {
            const data = ticketSnap.data() as TicketData;
            checkedInInfo = {
              checkedInAt: data.checkedInAt,
              checkedInBy: data.checkedInBy
            };
          }
        }
      } catch (fetchError: unknown) {
        // Ignorar erro ao buscar dados
        logger.error('Erro ao buscar info de check-in', fetchError as Error, 'API');
      }
      
      return NextResponse.json(
        { 
          error: 'Ticket já foi validado', 
          code: 'ALREADY_CHECKED_IN',
          status: 'error',
          ...checkedInInfo
        },
        { status: 409 }
      );
    }

    if (err.message === 'BILHETE_INVÁLIDO') {
      return NextResponse.json(
        { error: 'Bilhete inválido', code: 'NOT_FOUND', status: 'error' },
        { status: 404 }
      );
    }

    if (err.message === 'BILHETE_DE_OUTRO_EVENTO') {
      return NextResponse.json(
        { error: 'Bilhete de outro evento', code: 'WRONG_EVENT', status: 'error' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: err.message || 'Erro interno do servidor', status: 'error' },
      { status: 500 }
    );
  }
}

// Aplicar rate limiting: 30 requisições por minuto por IP (check-in precisa ser rápido)
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleValidateTicket(nextReq);
}, {
  maxRequests: 30,
  windowMs: 60 * 1000, // 1 minuto
});

