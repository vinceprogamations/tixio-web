import { NextResponse } from 'next/server';
import { FieldValue, type DocumentReference } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { inBackground, runAutomations } from '@/lib/notifications';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';
import { withRateLimit } from '@/utils/rateLimiter';

const FAILURES = {
  NOT_FOUND: { error: 'Ticket não encontrado', status: 404 },
  UNAUTHORIZED: { error: 'Ticket não pertence a este organizador', status: 403 },
  WRONG_EVENT: { error: 'Ticket não pertence a este evento', status: 403 },
  ALREADY_CHECKED_IN: { error: 'Ticket já foi validado', status: 409 },
} as const;

async function findTicket(value: string): Promise<DocumentReference | null> {
  // O QR Code pode trazer o ID do documento ou o código do ingresso.
  if (!value.includes('/')) {
    const byId = await adminDb.collection('tickets').doc(value).get();
    if (byId.exists) return byId.ref;
  }
  const codes = [...new Set([value, value.toLowerCase(), value.toUpperCase()])];
  const byCode = await adminDb.collection('tickets').where('code', 'in', codes).limit(1).get();
  return byCode.empty ? null : byCode.docs[0].ref;
}

async function handleValidateTicket(request: Request) {
  try {
    const organizerUid = await getRequestUid(request);
    if (!organizerUid) {
      return NextResponse.json({ error: 'Faça login novamente', code: 'UNAUTHENTICATED', status: 'error' }, { status: 401 });
    }

    const { ticketCode, ticketId, eventId } = await request.json();
    const value = ticketId || ticketCode;
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 128) {
      return NextResponse.json({ error: 'Código do ingresso inválido', status: 'error' }, { status: 400 });
    }

    const code = value.trim();
    const ref = await findTicket(code);

    // Conferência e baixa na mesma transação: duas leituras simultâneas não entram duas vezes.
    const result = await adminDb.runTransaction(async (trx) => {
      const ticket = ref ? (await trx.get(ref)).data() : undefined;
      if (!ref || !ticket) return { failure: 'NOT_FOUND' as const };
      if (ticket.organizerUid !== organizerUid) return { failure: 'UNAUTHORIZED' as const };
      if (eventId && ticket.eventId !== eventId) return { failure: 'WRONG_EVENT' as const };
      if (ticket.status === 'validado' || ticket.checkedIn) {
        return { failure: 'ALREADY_CHECKED_IN' as const, checkedInAt: ticket.checkedInAt };
      }

      trx.update(ref, {
        status: 'validado',
        checkedIn: true,
        checkedInAt: FieldValue.serverTimestamp(),
        checkedInBy: organizerUid,
      });
      return {
        ticket: {
          ticketId: ref.id,
          ticketCode: ticket.code,
          eventId: ticket.eventId,
          quantity: ticket.quantity || 1,
          buyerName: ticket.buyerName || 'Não informado',
          buyerEmail: ticket.buyerEmail || '',
          ticketType: ticket.ticketType || 'Pista',
        },
      };
    });

    const failure = 'failure' in result ? result.failure : null;
    await adminDb.collection('validationAttempts').add({
      ticketCode: code,
      organizerUid,
      eventId: eventId || null,
      status: failure ? 'failed' : 'success',
      errorCode: failure ?? null,
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      timestamp: FieldValue.serverTimestamp(),
    }).catch((error) => logger.error('Erro ao registrar auditoria', error, {}));

    if (failure) {
      const { error, status } = FAILURES[failure];
      const checkedInAt = 'checkedInAt' in result ? result.checkedInAt : undefined;
      return NextResponse.json(
        { error, code: failure, status: 'error', ...(checkedInAt && { checkedInAt: { seconds: checkedInAt.seconds } }) },
        { status }
      );
    }
    if ('ticket' in result && result.ticket) {
      const checkedEventId = result.ticket.eventId;
      inBackground(() => runAutomations({ eventId: checkedEventId, alertsOnly: true, conditions: ['checkins_reach'] }));
    }
    return NextResponse.json({ success: true, status: 'success', message: 'Ticket validado com sucesso!', ...result });
  } catch (error) {
    return createErrorResponse(error, 500, 'TICKET_VALIDATION_ERROR');
  }
}

// Várias portarias dividem a mesma rede, então a contagem é por sessão, e não por IP
export const POST = withRateLimit(handleValidateTicket, {
  maxRequests: 120,
  windowMs: 60 * 1000,
  getIdentifier: (request) => request.headers.get('authorization')?.slice(-64) ?? '',
});
