import { NextResponse } from 'next/server';
import { fulfillPayment, retrievePayment } from '@/lib/fulfillment';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

/**
 * Aviso do Stripe: emite o ingresso mesmo se o comprador fechar a página logo após pagar.
 * O corpo recebido serve só para saber qual pagamento conferir. Valor, status e comprador
 * vêm da consulta ao Stripe, então um aviso forjado não gera ingresso sem pagamento.
 */
async function handleStripeWebhook(request: Request) {
  const event = await request.json().catch(() => null);
  const paymentIntentId = event?.data?.object?.id;
  if (event?.type !== 'payment_intent.succeeded' || typeof paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
    return NextResponse.json({ received: true });
  }

  try {
    const payment = await retrievePayment(paymentIntentId);
    const { eventId, buyerEmail, buyerName, promoterLinkCode } = payment.metadata;
    if (eventId && buyerEmail) {
      await fulfillPayment(payment, { email: buyerEmail, name: buyerName, promoterLinkCode });
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    // Com erro 500, o Stripe tenta de novo mais tarde
    return createErrorResponse(error, 500, 'STRIPE_WEBHOOK_ERROR');
  }
}

export const POST = withRateLimit(handleStripeWebhook, { maxRequests: 100, windowMs: 60 * 1000 });
