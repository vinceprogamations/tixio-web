import { NextResponse } from 'next/server';
import { loadOrder, OrderError } from '@/lib/orders';
import { getRequestUid } from '@/lib/request-auth';
import { getStripe } from '@/lib/stripe-server';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';
import { sanitizeString, validateEmail } from '@/utils/validation';

// O Stripe aceita até 500 caracteres por campo
const text = (value: unknown) => (typeof value === 'string' ? sanitizeString(value).slice(0, 200) : '');

async function handlePaymentIntent(request: Request) {
  try {
    const body = await request.json();
    const order = await loadOrder(body);
    if (order.total < 50) {
      return NextResponse.json({ error: 'Valor mínimo não atingido' }, { status: 400 });
    }

    const paymentIntent = await getStripe().paymentIntents.create({
      amount: order.total,
      currency: 'brl',
      payment_method_types: ['card'],
      description: `Ingresso para evento - ${order.quantity} unidade(s)`,
      // Valores em centavos
      metadata: {
        eventId: order.eventId,
        organizerUid: order.organizerUid,
        userUid: (await getRequestUid(request)) ?? '',
        quantity: String(order.quantity),
        unitPrice: String(order.unitPrice),
        discount: String(order.discount),
        couponId: order.couponId,
        ticketTypeId: order.ticketTypeId ?? '',
        // Usados pelo aviso do Stripe se a página fechar antes da confirmação
        buyerEmail: validateEmail(body.buyerEmail).valid ? body.buyerEmail : '',
        buyerName: text(body.buyerName),
        promoterLinkCode: text(body.promoterLinkCode),
      },
    });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      discount: order.discount / 100,
      finalAmount: order.total / 100,
    });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return createErrorResponse(error, 500, 'PAYMENT_INTENT_ERROR');
  }
}

export const POST = withRateLimit(handlePaymentIntent, { maxRequests: 10, windowMs: 60 * 1000 });
