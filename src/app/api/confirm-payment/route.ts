import { NextResponse } from 'next/server';
import { fulfillPayment, retrievePayment } from '@/lib/fulfillment';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';
import { sanitizeString, validateEmail } from '@/utils/validation';

const text = (value: unknown) => (typeof value === 'string' ? sanitizeString(value) : undefined);

async function handleConfirmPayment(request: Request) {
  try {
    const { paymentIntentId, clientSecret, buyerName, buyerEmail, buyerCpf, promoterLinkCode } = await request.json();

    if (typeof paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId) || typeof clientSecret !== 'string') {
      return NextResponse.json({ error: 'Pagamento inválido' }, { status: 400 });
    }
    if (!validateEmail(buyerEmail).valid) {
      return NextResponse.json({ error: 'E-mail do comprador inválido' }, { status: 400 });
    }

    const payment = await retrievePayment(paymentIntentId);
    // O client secret só é conhecido por quem iniciou o pagamento.
    if (payment.client_secret !== clientSecret) {
      return NextResponse.json({ error: 'Pagamento inválido' }, { status: 403 });
    }

    const result = await fulfillPayment(payment, {
      name: text(buyerName),
      email: buyerEmail,
      cpf: text(buyerCpf),
      promoterLinkCode: text(promoterLinkCode),
    });
    if (result.status === 'unpaid') {
      return NextResponse.json({ error: 'Pagamento não foi concluído com sucesso' }, { status: 400 });
    }
    if (result.status === 'refunded') {
      const reason = result.eventGone === undefined ? 'A compra não pôde ser concluída' : `${result.eventGone ? 'O evento saiu do ar' : 'Os ingressos acabaram'} antes da confirmação`;
      return NextResponse.json(
        { error: `${reason}. O valor foi devolvido.`, code: 'REFUNDED' },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: true, message: 'Compra realizada com sucesso!', ticketCode: result.ticketCode });
  } catch (error) {
    return createErrorResponse(error, 500, 'PAYMENT_CONFIRMATION_ERROR');
  }
}

export const POST = withRateLimit(handleConfirmPayment, { maxRequests: 20, windowMs: 60 * 1000 });
