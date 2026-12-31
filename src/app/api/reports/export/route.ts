import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { logger } from '@/utils/logger';
import { getRequestUid } from '@/lib/request-auth';
import { csvCell } from '@/utils/csv';

const brazilTime = (date: Date) => date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/**
 * API de Exportação Assíncrona
 * 
 * Esta API aceita pedidos de exportação e retorna 202 Accepted.
 * A geração real do arquivo deve ser feita por uma Cloud Function.
 * 
 * Por enquanto, retornamos um link para download direto (para desenvolvimento).
 * Em produção, isso deve disparar uma Cloud Function que:
 * 1. Gera o arquivo (CSV/PDF)
 * 2. Salva no Firebase Storage
 * 3. Envia email com link de download
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { eventId, organizerUid, format = 'csv', scope = 'all', ticketIds } = body;

    if (scope === 'page' && (!Array.isArray(ticketIds) || ticketIds.length > 200)) {
      return NextResponse.json({ error: 'Lista de ingressos inválida' }, { status: 400 });
    }

    if (!eventId || !organizerUid) {
      return NextResponse.json(
        { error: 'eventId e organizerUid são obrigatórios' },
        { status: 400 }
      );
    }

    if ((await getRequestUid(request)) !== organizerUid) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    // Verificar se o organizador é dono do evento
    const eventSnap = await adminDb.collection('events').doc(eventId).get();
    
    if (!eventSnap.exists) {
      return NextResponse.json(
        { error: 'Evento não encontrado' },
        { status: 404 }
      );
    }

    const eventData = eventSnap.data()!;
    if (eventData.organizerUid !== organizerUid) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      );
    }

    // Buscar tickets do evento
    const ticketsQuery = adminDb.collection('tickets')
      .where('eventId', '==', eventId)
      .where('organizerUid', '==', organizerUid);
    
    const ticketsSnap = await ticketsQuery.get();
    let tickets = ticketsSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // A página traz só o que está na tela, na ordem em que aparece (com a busca e a ordenação de quem pediu)
    if (scope === 'page') {
      const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
      tickets = ticketIds.flatMap((id: string) => byId.get(id) ?? []);
    }

    logger.info('Exportação iniciada', {
      eventId,
      format,
      scope,
      totalTickets: tickets.length
    });

    // Por enquanto, gerar o arquivo diretamente (síncrono)
    // Em produção, isso deve ser assíncrono via Cloud Function
    if (format === 'csv') {
      const csv = generateCSV(tickets, eventData);
      return NextResponse.json({
        success: true,
        message: 'Exportação concluída',
        // Em produção, retornar apenas: { jobId: '...', status: 'processing' }
        downloadUrl: `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`,
        filename: `participantes-${eventId}-${Date.now()}.csv`
      });
    } else if (format === 'pdf') {
      // PDF será gerado no frontend por enquanto
      // Em produção, usar uma biblioteca server-side
      return NextResponse.json({
        success: true,
        message: 'Exportação PDF deve ser feita no frontend',
        // TODO: Implementar geração server-side de PDF
      });
    }

    return NextResponse.json(
      { error: 'Formato não suportado' },
      { status: 400 }
    );

  } catch (error: any) {
    logger.error('Erro ao exportar relatório', error);
    return NextResponse.json(
      { error: 'Erro ao exportar relatório' },
      { status: 500 }
    );
  }
}

/**
 * Gera CSV com colunas úteis (sem IDs técnicos)
 */
function generateCSV(tickets: any[], eventData: any): string {
  // Cabeçalho
  const headers = [
    'Nome',
    'Email',
    'CPF',
    'Tipo de Bilhete',
    'Quantidade',
    'Preço Pago (R$)',
    'Cupom Usado',
    'Data da Compra',
    'Status do Check-in',
    'Data do Check-in',
    'Código do Bilhete'
  ];

  // Linhas de dados
  const rows = tickets.map(ticket => {
    const createdAt = ticket.createdAt?.toDate 
      ? ticket.createdAt.toDate() 
      : (ticket.createdAt?.seconds 
        ? new Date(ticket.createdAt.seconds * 1000) 
        : new Date());
    
    const checkedInAt = ticket.checkedInAt?.toDate 
      ? ticket.checkedInAt.toDate() 
      : (ticket.checkedInAt?.seconds 
        ? new Date(ticket.checkedInAt.seconds * 1000) 
        : null);

    return [
      ticket.buyerName || 'Não informado',
      ticket.buyerEmail || '',
      ticket.buyerCpf || '',
      ticket.ticketType || 'Ingresso',
      ticket.quantity || 1,
      (ticket.price || 0).toFixed(2),
      ticket.couponCode || '',
      brazilTime(createdAt),
      ticket.checkedIn || ticket.status === 'validado' ? 'Sim' : 'Não',
      checkedInAt ? brazilTime(checkedInAt) : '',
      ticket.code || ''
    ];
  });

  // Combinar cabeçalho e linhas
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(csvCell).join(','))
  ].join('\n');

  // Adicionar BOM para Excel reconhecer UTF-8
  return '\ufeff' + csvContent;
}

