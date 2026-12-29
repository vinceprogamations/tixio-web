import { NextResponse } from 'next/server';
import { getStripe } from '@/lib/stripe-server';
import { issueTicket, SoldOutError } from '@/lib/tickets-server';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';
import { sanitizeString, validateEmail } from '@/utils/validation';

const text = (value: unknown) => (typeof value === 'string' ? sanitizeString(value) : undefined);

async function handleConfirmPayment(request: Request) {
  try {
    const { paymentIntentId, clientSecret, buyerName, buyerEmail, buyerCpf, promoterLinkCode } = await request.json();

    if (typeof paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9]+$/.test(paymentIntentId) || typeof clientSecret !== 'string') {
      return NextResponse.json({ error: 'Pagamento inválido' }, { status: 400 });
    }
    if (!validateEmail(buyerEmail).valid) {
      return NextResponse.json({ error: 'E-mail do comprador inválido' }, { status: 400 });
    }

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] });
    // O client secret só é conhecido por quem iniciou o pagamento.
    if (paymentIntent.client_secret !== clientSecret) {
      return NextResponse.json({ error: 'Pagamento inválido' }, { status: 403 });
    }
    if (paymentIntent.status !== 'succeeded') {
      return NextResponse.json({ error: 'Pagamento não foi concluído com sucesso' }, { status: 400 });
    }

    const refunded = { error: 'Os ingressos acabaram antes da confirmação. O valor foi devolvido.', code: 'REFUNDED' };
    const charge = paymentIntent.latest_charge;
    if (charge && typeof charge !== 'string' && charge.refunded) {
      return NextResponse.json(refunded, { status: 409 });
    }

    const ticketCode = await issueTicket(paymentIntent.id, paymentIntent.metadata, {
      name: text(buyerName),
      email: buyerEmail,
      cpf: text(buyerCpf),
      promoterLinkCode: text(promoterLinkCode),
    }).catch(async (error) => {
      if (!(error instanceof SoldOutError)) throw error;
      await stripe.refunds.create({ payment_intent: paymentIntent.id }, { idempotencyKey: `refund_${paymentIntent.id}` });
      return null;
    });
    if (!ticketCode) return NextResponse.json(refunded, { status: 409 });
    return NextResponse.json({ success: true, message: 'Compra realizada com sucesso!', ticketCode });
  } catch (error) {
    return createErrorResponse(error, 500, 'PAYMENT_CONFIRMATION_ERROR');
  }
}

export const POST = withRateLimit(handleConfirmPayment, { maxRequests: 20, windowMs: 60 * 1000 });
