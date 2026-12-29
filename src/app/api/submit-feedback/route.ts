import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';

async function handleSubmitFeedback(request: NextRequest) {
  try {
    const { eventId, ticketId, npsScore, feedback, rating, userUid } = await request.json();

    if (!eventId || !userUid) {
      return NextResponse.json(
        { error: 'eventId e userUid são obrigatórios' },
        { status: 400 }
      );
    }

    // Verificar se já existe feedback para este ticket
    if (ticketId) {
      const existingFeedback = await getDocs(
        query(
          collection(db, 'feedback'),
          where('ticketId', '==', ticketId),
          where('userUid', '==', userUid)
        )
      );

      if (!existingFeedback.empty) {
        return NextResponse.json(
          { error: 'Feedback já enviado para este ingresso' },
          { status: 409 }
        );
      }
    }

    // Salvar feedback
    const feedbackDoc = await addDoc(collection(db, 'feedback'), {
      eventId,
      ticketId: ticketId || null,
      userUid,
      npsScore: npsScore || null, // 0-10
      rating: rating || null, // 1-5 estrelas
      feedback: feedback || null,
      createdAt: serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      message: 'Feedback enviado com sucesso!',
      feedbackId: feedbackDoc.id,
    });

  } catch (error) {
    logger.error('Erro ao salvar feedback', error, {});
    return createErrorResponse(error, 500, 'FEEDBACK_SUBMIT_ERROR');
  }
}

// Aplicar rate limiting: 10 requisições por minuto por IP
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleSubmitFeedback(nextReq);
}, {
  maxRequests: 10,
  windowMs: 60 * 1000, // 1 minuto
});

