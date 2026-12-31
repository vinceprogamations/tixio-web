import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

/** Tentativas de check-in recusadas do organizador logado. */
async function handleGetValidationAttempts(request: Request) {
  try {
    const organizerUid = await getRequestUid(request);
    if (!organizerUid) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const params = new URL(request.url).searchParams;
    const eventId = params.get('eventId');
    const hours = Number(params.get('hours')) || 24;
    const since = Date.now() - hours * 60 * 60 * 1000;
    const snap = await adminDb.collection('validationAttempts')
      .where('organizerUid', '==', organizerUid).where('status', '==', 'failed').get();

    const counts: Record<string, number> = {};
    let totalAttempts = 0;
    for (const doc of snap.docs) {
      const { ticketCode, timestamp, eventId: attemptEvent } = doc.data();
      if (eventId && attemptEvent !== eventId) continue;
      if (!timestamp || timestamp.toMillis() < since) continue;
      totalAttempts++;
      counts[ticketCode] = (counts[ticketCode] || 0) + 1;
    }
    const repeatedAttempts = Object.entries(counts)
      .filter(([, count]) => count >= 3)
      .map(([ticketCode, attempts]) => ({ ticketCode, attempts }));

    return NextResponse.json({ success: true, totalAttempts, repeatedAttempts, suspicious: repeatedAttempts.length > 0 });
  } catch (error) {
    return createErrorResponse(error, 500, 'VALIDATION_ATTEMPTS_FETCH_ERROR');
  }
}

export const GET = withRateLimit(handleGetValidationAttempts, { maxRequests: 20, windowMs: 60 * 1000 });
