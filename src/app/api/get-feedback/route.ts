import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';

export const revalidate = 60; // Cache por 60 segundos

async function handleGetFeedback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get('eventId');
    const organizerUid = searchParams.get('organizerUid');
    const userUid = searchParams.get('userUid');

    if (!eventId && !organizerUid && !userUid) {
      return NextResponse.json(
        { error: 'eventId, organizerUid ou userUid é obrigatório' },
        { status: 400 }
      );
    }

    let feedbackQuery;

    if (userUid) {
      // Buscar feedback do usuário
      feedbackQuery = query(
        collection(db, 'feedback'),
        where('userUid', '==', userUid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
    } else if (eventId) {
      // Buscar feedback de um evento específico
      feedbackQuery = query(
        collection(db, 'feedback'),
        where('eventId', '==', eventId),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
    } else if (organizerUid) {
      // Buscar feedback de todos os eventos do organizador
      // Primeiro, buscar eventos do organizador
      const eventsQuery = query(
        collection(db, 'events'),
        where('organizerUid', '==', organizerUid)
      );
      const eventsSnap = await getDocs(eventsQuery);
      const eventIds = eventsSnap.docs.map(d => d.id);

      if (eventIds.length === 0) {
        return NextResponse.json({
          success: true,
          feedback: [],
          stats: {
            total: 0,
            averageNPS: 0,
            averageRating: 0,
            promoters: 0,
            detractors: 0,
            passives: 0,
          },
        });
      }

      // Buscar feedback para todos os eventos
      const allFeedback: Array<{ id: string; npsScore?: number; rating?: number }> = [];
      for (const eId of eventIds) {
        const fbQuery = query(
          collection(db, 'feedback'),
          where('eventId', '==', eId),
          orderBy('createdAt', 'desc')
        );
        const fbSnap = await getDocs(fbQuery);
        allFeedback.push(...fbSnap.docs.map(d => ({ id: d.id, ...d.data() } as { id: string; npsScore?: number; rating?: number })));
      }

      // Calcular estatísticas
      const npsScores = allFeedback
        .map(f => f.npsScore)
        .filter((s): s is number => typeof s === 'number');
      const ratings = allFeedback
        .map(f => f.rating)
        .filter((r): r is number => typeof r === 'number');

      const promoters = npsScores.filter(s => s >= 9).length;
      const detractors = npsScores.filter(s => s <= 6).length;
      const passives = npsScores.length - promoters - detractors;
      const averageNPS = npsScores.length > 0
        ? npsScores.reduce((a, b) => a + b, 0) / npsScores.length
        : 0;
      const averageRating = ratings.length > 0
        ? ratings.reduce((a, b) => a + b, 0) / ratings.length
        : 0;

      return NextResponse.json({
        success: true,
        feedback: allFeedback.slice(0, 100),
        stats: {
          total: allFeedback.length,
          averageNPS: Math.round(averageNPS * 10) / 10,
          averageRating: Math.round(averageRating * 10) / 10,
          promoters,
          detractors,
          passives,
          nps: npsScores.length > 0
            ? Math.round(((promoters - detractors) / npsScores.length) * 100)
            : 0,
        },
      });
    } else {
      return NextResponse.json(
        { error: 'Parâmetros inválidos' },
        { status: 400 }
      );
    }

    const feedbackSnap = await getDocs(feedbackQuery);
    const feedback = feedbackSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Array<{ id: string; npsScore?: number; rating?: number }>;

    // Calcular estatísticas se for feedback de evento
    if (eventId && feedback.length > 0) {
      const npsScores = feedback
        .map(f => f.npsScore)
        .filter((s): s is number => typeof s === 'number');
      const ratings = feedback
        .map(f => f.rating)
        .filter((r): r is number => typeof r === 'number');

      const promoters = npsScores.filter(s => s >= 9).length;
      const detractors = npsScores.filter(s => s <= 6).length;
      const passives = npsScores.length - promoters - detractors;
      const averageNPS = npsScores.length > 0
        ? npsScores.reduce((a, b) => a + b, 0) / npsScores.length
        : 0;
      const averageRating = ratings.length > 0
        ? ratings.reduce((a, b) => a + b, 0) / ratings.length
        : 0;

      return NextResponse.json({
        success: true,
        feedback,
        stats: {
          total: feedback.length,
          averageNPS: Math.round(averageNPS * 10) / 10,
          averageRating: Math.round(averageRating * 10) / 10,
          promoters,
          detractors,
          passives,
          nps: npsScores.length > 0
            ? Math.round(((promoters - detractors) / npsScores.length) * 100)
            : 0,
        },
      });
    }

    return NextResponse.json({
      success: true,
      feedback,
    });

  } catch (error) {
    logger.error('Erro ao buscar feedback', error, {});
    return createErrorResponse(error, 500, 'FEEDBACK_FETCH_ERROR');
  }
}

// Aplicar rate limiting: 30 requisições por minuto por IP
export const GET = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleGetFeedback(nextReq);
}, {
  maxRequests: 30,
  windowMs: 60 * 1000, // 1 minuto
});

