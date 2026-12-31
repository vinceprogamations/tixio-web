import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';
import { sanitizeString } from '@/utils/validation';

const inRange = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && value >= min && value <= max ? value : null;

async function handleSubmitFeedback(request: Request) {
  try {
    const userUid = await getRequestUid(request);
    if (!userUid) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const { ticketId, npsScore, rating, feedback } = await request.json();
    if (typeof ticketId !== 'string' || !ticketId || ticketId.includes('/')) {
      return NextResponse.json({ error: 'Ingresso inválido' }, { status: 400 });
    }
    const ticket = (await adminDb.collection('tickets').doc(ticketId).get()).data();
    if (!ticket || ticket.userUid !== userUid) {
      return NextResponse.json({ error: 'Ingresso não encontrado' }, { status: 404 });
    }

    const previous = await adminDb.collection('feedback')
      .where('ticketId', '==', ticketId).where('userUid', '==', userUid).limit(1).get();
    if (!previous.empty) {
      return NextResponse.json({ error: 'Feedback já enviado para este ingresso' }, { status: 409 });
    }

    // O ID é o do ingresso: envios simultâneos gravam um só
    const saved = adminDb.collection('feedback').doc(ticketId);
    await saved.create({
      eventId: ticket.eventId,
      ticketId,
      userUid,
      npsScore: inRange(npsScore, 0, 10),
      rating: inRange(rating, 1, 5),
      feedback: typeof feedback === 'string' ? sanitizeString(feedback) : null,
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ success: true, message: 'Feedback enviado com sucesso!', feedbackId: saved.id });
  } catch (error) {
    if ((error as { code?: unknown }).code === 6) {
      return NextResponse.json({ error: 'Feedback já enviado para este ingresso' }, { status: 409 });
    }
    return createErrorResponse(error, 500, 'FEEDBACK_SUBMIT_ERROR');
  }
}

export const POST = withRateLimit(handleSubmitFeedback, { maxRequests: 10, windowMs: 60 * 1000 });
