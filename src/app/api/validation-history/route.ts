import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

/** Check-ins feitos nos eventos do organizador logado. */
async function handleGetValidationHistory(request: Request) {
  try {
    const organizerUid = await getRequestUid(request);
    if (!organizerUid) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const params = new URL(request.url).searchParams;
    const eventId = params.get('eventId');
    const limit = Math.min(Math.max(Number(params.get('limit')) || 50, 1), 200);

    let query = adminDb.collection('tickets').where('organizerUid', '==', organizerUid);
    if (eventId) query = query.where('eventId', '==', eventId);
    const snap = await query.where('checkedIn', '==', true).get();

    const history = snap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ticketCode: data.code,
          buyerName: data.buyerName || 'Não informado',
          buyerEmail: data.buyerEmail || null,
          quantity: data.quantity || 1,
          checkedInAt: data.checkedInAt?.toDate?.().toISOString() ?? null,
          checkedInBy: data.checkedInBy || null,
          eventId: data.eventId,
        };
      })
      .sort((a, b) => (b.checkedInAt ?? '').localeCompare(a.checkedInAt ?? ''))
      .slice(0, limit);

    return NextResponse.json({ success: true, history, total: history.length });
  } catch (error) {
    return createErrorResponse(error, 500, 'VALIDATION_HISTORY_ERROR');
  }
}

export const GET = withRateLimit(handleGetValidationHistory, { maxRequests: 30, windowMs: 60 * 1000 });
