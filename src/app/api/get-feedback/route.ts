import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

const average = (values: number[]) =>
  values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0;

/** Resumo das avaliações dos eventos do organizador logado. */
async function handleGetFeedback(request: Request) {
  try {
    const organizerUid = await getRequestUid(request);
    if (!organizerUid) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const events = await adminDb.collection('events').where('organizerUid', '==', organizerUid).get();
    const snaps = await Promise.all(
      events.docs.map((event) => adminDb.collection('feedback').where('eventId', '==', event.id).get())
    );
    const all = snaps.flatMap((snap) => snap.docs.map((doc) => doc.data()));
    const nps = all.map((f) => f.npsScore).filter((s): s is number => typeof s === 'number');
    const ratings = all.map((f) => f.rating).filter((r): r is number => typeof r === 'number');
    const promoters = nps.filter((s) => s >= 9).length;
    const detractors = nps.filter((s) => s <= 6).length;

    return NextResponse.json({
      success: true,
      stats: {
        total: all.length,
        averageNPS: average(nps),
        averageRating: average(ratings),
        promoters,
        detractors,
        passives: nps.length - promoters - detractors,
        nps: nps.length ? Math.round(((promoters - detractors) / nps.length) * 100) : 0,
      },
    });
  } catch (error) {
    return createErrorResponse(error, 500, 'FEEDBACK_FETCH_ERROR');
  }
}

export const GET = withRateLimit(handleGetFeedback, { maxRequests: 30, windowMs: 60 * 1000 });
