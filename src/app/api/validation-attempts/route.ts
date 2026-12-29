import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';

// Registrar tentativa de validação (para auditoria e detecção de fraude)
async function handlePostValidationAttempt(request: NextRequest) {
  try {
    const { ticketCode, organizerUid, eventId, status, errorCode, ipAddress } = await request.json();

    if (!ticketCode || !organizerUid) {
      return NextResponse.json(
        { error: 'Dados obrigatórios não fornecidos' },
        { status: 400 }
      );
    }

    // Registrar tentativa de validação
    await addDoc(collection(db, 'validationAttempts'), {
      ticketCode,
      organizerUid,
      eventId: eventId || null,
      status: status || 'failed', // 'success' ou 'failed'
      errorCode: errorCode || null,
      ipAddress: ipAddress || null,
      timestamp: serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      message: 'Tentativa registrada',
    });

  } catch (error) {
    logger.error('Erro ao registrar tentativa', error, {});
    return createErrorResponse(error, 500, 'VALIDATION_ATTEMPT_ERROR');
  }
}

// Buscar tentativas suspeitas
async function handleGetValidationAttempts(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const organizerUid = searchParams.get('organizerUid');
    const eventId = searchParams.get('eventId');
    const hours = parseInt(searchParams.get('hours') || '24');

    if (!organizerUid) {
      return NextResponse.json(
        { error: 'organizerUid é obrigatório' },
        { status: 400 }
      );
    }

    const since = new Date();
    since.setHours(since.getHours() - hours);

    // Buscar tentativas falhas recentes
    const attemptsQuery = query(
      collection(db, 'validationAttempts'),
      where('organizerUid', '==', organizerUid),
      where('status', '==', 'failed')
    );

    const attemptsSnap = await getDocs(attemptsQuery);
    
    const attempts = attemptsSnap.docs
      .map(doc => {
        const data = doc.data();
        const timestamp = data.timestamp?.toDate ? data.timestamp.toDate() : null;
        return {
          id: doc.id,
          ticketCode: data.ticketCode,
          errorCode: data.errorCode,
          timestamp: timestamp?.toISOString() || null,
          ipAddress: data.ipAddress,
          eventId: data.eventId,
        };
      })
      .filter(attempt => {
        if (!attempt.timestamp) return false;
        return new Date(attempt.timestamp) >= since;
      });

    // Agrupar por código de ticket para detectar tentativas repetidas
    const suspiciousAttempts: Record<string, number> = {};
    attempts.forEach(attempt => {
      const code = attempt.ticketCode;
      suspiciousAttempts[code] = (suspiciousAttempts[code] || 0) + 1;
    });

    // Filtrar códigos com múltiplas tentativas falhas
    const repeatedAttempts = Object.entries(suspiciousAttempts)
      .filter(([, count]) => count >= 3)
      .map(([code, count]) => ({ ticketCode: code, attempts: count }));

    return NextResponse.json({
      success: true,
      totalAttempts: attempts.length,
      repeatedAttempts,
      suspicious: repeatedAttempts.length > 0,
    });

  } catch (error) {
    logger.error('Erro ao buscar tentativas', error, {});
    return createErrorResponse(error, 500, 'VALIDATION_ATTEMPTS_FETCH_ERROR');
  }
}

// Aplicar rate limiting: 20 requisições por minuto por IP
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handlePostValidationAttempt(nextReq);
}, {
  maxRequests: 20,
  windowMs: 60 * 1000, // 1 minuto
});

export const GET = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleGetValidationAttempts(nextReq);
}, {
  maxRequests: 20,
  windowMs: 60 * 1000, // 1 minuto
});

