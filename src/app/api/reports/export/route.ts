import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { logger } from '@/utils/logger';
import { isOrganizerRequest } from '@/lib/require-organizer';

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
    const { eventId, organizerUid, format = 'csv', scope = 'all', page = 1, pageSize = 50 } = body;

    if (!eventId || !organizerUid) {
      return NextResponse.json(
        { error: 'eventId e organizerUid são obrigatórios' },
        { status: 400 }
      );
    }

    if (!(await isOrganizerRequest(request, organizerUid))) {

      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    }


    // Verificar se o organizador é dono do evento
    const eventRef = doc(db, 'events', eventId);
    const eventSnap = await getDoc(eventRef);
    
    if (!eventSnap.exists()) {
      return NextResponse.json(
        { error: 'Evento não encontrado' },
        { status: 404 }
      );
    }

    const eventData = eventSnap.data();
    if (eventData.organizerUid !== organizerUid) {
      return NextResponse.json(
        { error: 'Acesso negado' },
        { status: 403 }
      );
    }

    // Buscar tickets do evento
    const ticketsQuery = query(
      collection(db, 'tickets'),
      where('eventId', '==', eventId),
      where('organizerUid', '==', organizerUid)
    );
    
    const ticketsSnap = await getDocs(ticketsQuery);
    let tickets = ticketsSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Se scope é 'page', aplicar paginação
    if (scope === 'page') {
      const startIndex = (page - 1) * pageSize;
      const endIndex = startIndex + pageSize;
      tickets = tickets.slice(startIndex, endIndex);
    }

    logger.info('Exportação iniciada', 'API', {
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
    logger.error('Erro ao exportar relatório', error, 'API');
    return NextResponse.json(
      { error: 'Erro ao exportar relatório', details: error.message },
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
      'Inteira', // TODO: Buscar tipo de bilhete do evento
      (ticket.price || 0).toFixed(2),
      ticket.couponCode || '',
      createdAt.toLocaleString('pt-BR'),
      ticket.checkedIn || ticket.status === 'validado' ? 'Sim' : 'Não',
      checkedInAt ? checkedInAt.toLocaleString('pt-BR') : '',
      ticket.code || ''
    ];
  });

  // Combinar cabeçalho e linhas
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  // Adicionar BOM para Excel reconhecer UTF-8
  return '\ufeff' + csvContent;
}

