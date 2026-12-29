import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';

export const revalidate = 30; // Cache por 30 segundos

async function handleGetValidationHistory(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const organizerUid = searchParams.get('organizerUid');
    const eventId = searchParams.get('eventId');
    const limitCount = parseInt(searchParams.get('limit') || '50');

    if (!organizerUid) {
      return NextResponse.json(
        { error: 'organizerUid é obrigatório' },
        { status: 400 }
      );
    }

    // Buscar tickets validados
    let ticketsQuery = query(
      collection(db, 'tickets'),
      where('organizerUid', '==', organizerUid),
      where('checkedIn', '==', true),
      orderBy('checkedInAt', 'desc'),
      limit(limitCount)
    );

    if (eventId) {
      ticketsQuery = query(
        collection(db, 'tickets'),
        where('organizerUid', '==', organizerUid),
        where('eventId', '==', eventId),
        where('checkedIn', '==', true),
        orderBy('checkedInAt', 'desc'),
        limit(limitCount)
      );
    }

    const ticketsSnap = await getDocs(ticketsQuery);
    
    const history = ticketsSnap.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ticketCode: data.code,
        buyerName: data.buyerName || 'Não informado',
        buyerEmail: data.buyerEmail || null,
        quantity: data.quantity || 1,
        checkedInAt: data.checkedInAt?.toDate ? data.checkedInAt.toDate().toISOString() : null,
        checkedInBy: data.checkedInBy || null,
        eventId: data.eventId,
      };
    });

    return NextResponse.json({
      success: true,
      history,
      total: history.length,
    });

  } catch (error) {
    logger.error('Erro ao buscar histórico', error, {});
    return createErrorResponse(error, 500, 'VALIDATION_HISTORY_ERROR');
  }
}

// Aplicar rate limiting: 30 requisições por minuto por IP
export const GET = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleGetValidationHistory(nextReq);
}, {
  maxRequests: 30,
  windowMs: 60 * 1000, // 1 minuto
});

