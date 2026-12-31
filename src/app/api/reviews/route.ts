import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { brazilDay } from '@/lib/brazil-day';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';
import { sanitizeString, validateFirestoreId } from '@/utils/validation';

const validId = (id: unknown): id is string => typeof id === 'string' && validateFirestoreId(id).valid;
const reviewsBy = (uid: string, eventId: string) =>
  adminDb.collection('reviews').where('eventId', '==', eventId).where('userUid', '==', uid).limit(1);

/** Diz se quem está logado já avaliou o evento. */
export async function GET(request: Request) {
  try {
    const uid = await getRequestUid(request);
    if (!uid) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    const eventId = new URL(request.url).searchParams.get('eventId');
    if (!validId(eventId)) return NextResponse.json({ error: 'Evento inválido' }, { status: 400 });
    return NextResponse.json({ reviewed: !(await reviewsBy(uid, eventId).get()).empty });
  } catch (error) {
    return createErrorResponse(error, 500, 'REVIEW_FETCH_ERROR');
  }
}

/** Uma avaliação por pessoa e evento, só de quem tem ingresso e depois que o evento acontece. */
async function handleReview(request: Request) {
  try {
    const uid = await getRequestUid(request);
    if (!uid) return NextResponse.json({ error: 'Faça login para avaliar' }, { status: 401 });

    const { eventId, rating, comment } = await request.json();
    if (!validId(eventId) || !Number.isInteger(rating) || rating < 1 || rating > 5 || (comment != null && typeof comment !== 'string')) {
      return NextResponse.json({ error: 'Avaliação inválida' }, { status: 400 });
    }

    const [event, ticket, previous] = await Promise.all([
      adminDb.collection('events').doc(eventId).get().then((doc) => doc.data()),
      adminDb.collection('tickets').where('eventId', '==', eventId).where('userUid', '==', uid).limit(1).get(),
      reviewsBy(uid, eventId).get(),
    ]);
    if (!event || ticket.empty) return NextResponse.json({ error: 'Só quem tem ingresso pode avaliar este evento' }, { status: 403 });
    if (event.date > brazilDay()) return NextResponse.json({ error: 'Você pode avaliar depois que o evento acontecer' }, { status: 409 });
    if (!previous.empty) return NextResponse.json({ error: 'Você já avaliou este evento' }, { status: 409 });

    await adminDb.collection('reviews').doc(`${uid}_${eventId}`).create({
      eventId,
      eventName: event.eventName ?? null,
      organizerUid: event.organizerUid,
      userUid: uid,
      rating,
      comment: (comment && sanitizeString(comment).slice(0, 500)) || null,
      createdAt: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as { code?: unknown }).code === ALREADY_EXISTS) {
      return NextResponse.json({ error: 'Você já avaliou este evento' }, { status: 409 });
    }
    return createErrorResponse(error, 500, 'REVIEW_SUBMIT_ERROR');
  }
}

/** Código do Firestore quando dois envios simultâneos criam o mesmo documento. */
const ALREADY_EXISTS = 6;

export const POST = withRateLimit(handleReview, { maxRequests: 10, windowMs: 60 * 1000 });
