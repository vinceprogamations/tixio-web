import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { validateSchema, validatePositiveNumber, validateFirestoreId, validateString } from '@/utils/validation';
import { logger } from '@/utils/logger';
import { retryWithBackoff } from '@/utils/performance';

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('Missing STRIPE_SECRET_KEY environment variable');
  }
  return new Stripe(secretKey, {
    apiVersion: '2024-06-20',
  });
}

async function handlePaymentIntent(request: NextRequest) {
  try {
    const body = await request.json();
    const { eventId, quantity, unitPrice, feePercent = 0, userUid, organizerUid, couponCode } = body;

    // Validação robusta com schema
    const validation = validateSchema(body, {
      eventId: (v) => validateFirestoreId(v),
      quantity: (v) => validatePositiveNumber(v, 1, 100),
      unitPrice: (v) => validatePositiveNumber(v, 0, 100000),
      feePercent: (v) => validatePositiveNumber(v, 0, 100),
      userUid: (v) => validateFirestoreId(v),
      organizerUid: (v) => validateFirestoreId(v),
      couponCode: (v) => v ? validateString(v, 0, 50) : { valid: true, errors: [], sanitized: '' },
    });

    if (!validation.valid) {
      logger.warn('Validação falhou em create-payment-intent', 'API', { errors: validation.errors });
      return NextResponse.json(
        { error: 'Dados inválidos', details: validation.errors },
        { status: 400 }
      );
    }

    const sanitized = validation.sanitized! as {
      eventId: string;
      quantity: number;
      unitPrice: number;
      feePercent: number;
      userUid: string;
      organizerUid: string;
      couponCode?: string;
    };

    // Calcular valor total em centavos (Stripe usa centavos)
    let subtotal = sanitized.unitPrice * sanitized.quantity;
    let discount = 0;
    let couponId = null;

    // Validar e aplicar cupom se fornecido
    if (sanitized.couponCode && sanitized.couponCode.trim()) {
      try {
        const q = query(
          collection(db, "cupons"),
          where("codigo", "==", sanitized.couponCode.trim().toUpperCase()),
          where("organizerUid", "==", sanitized.organizerUid),
          limit(1)
        );
        const couponSnap = await getDocs(q);
        
        if (!couponSnap.empty) {
          const couponData = couponSnap.docs[0].data();
          couponId = couponSnap.docs[0].id;
          
          // Calcular desconto
          if (couponData.tipo === "percent") {
            discount = subtotal * (Number(couponData.valor) / 100);
          } else {
            discount = Math.min(Number(couponData.valor), subtotal); // Não pode descontar mais que o total
          }
          
          subtotal = subtotal - discount;
          if (subtotal < 0) subtotal = 0;
        } else {
          return NextResponse.json(
            { error: 'Cupom inválido ou não encontrado' },
            { status: 400 }
          );
        }
      } catch (couponError) {
        console.error('Erro ao validar cupom:', couponError);
        return NextResponse.json(
          { error: 'Erro ao validar cupom' },
          { status: 500 }
        );
      }
    }

    const fee = subtotal * (sanitized.feePercent / 100);
    const totalAmount = Math.round((subtotal + fee) * 100);

    // Validação de segurança: valor mínimo
    if (totalAmount < 50) { // Mínimo R$ 0,50
      logger.warn('Valor muito baixo rejeitado', 'API', { totalAmount });
      return NextResponse.json(
        { error: 'Valor mínimo não atingido' },
        { status: 400 }
      );
    }

    // Criar Payment Intent (com retry para falhas de rede e timeout)
    const stripe = getStripe();
    const paymentIntent = await retryWithBackoff(
      () => stripe.paymentIntents.create({
      amount: totalAmount,
      currency: 'brl',
      metadata: {
        eventId: sanitized.eventId,
        quantity: sanitized.quantity.toString(),
        unitPrice: sanitized.unitPrice.toString(),
        feePercent: sanitized.feePercent.toString(),
        userUid: sanitized.userUid,
        organizerUid: sanitized.organizerUid,
        couponCode: sanitized.couponCode || '',
        couponId: couponId || '',
        discount: discount.toString(),
      },
      description: `Ingresso para evento - ${sanitized.quantity} unidade(s)${sanitized.couponCode ? ` (Cupom: ${sanitized.couponCode})` : ''}`,
      }),
      3, // 3 tentativas
      1000, // 1 segundo inicial
      15000 // 15s timeout por tentativa
    );

    logger.info('Payment Intent criado com sucesso', 'API', { paymentIntentId: paymentIntent.id });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      discount: discount,
      finalAmount: subtotal + fee,
    });
  } catch (error) {
    logger.error('Erro ao criar Payment Intent', error, {});
    const { createErrorResponse } = require('@/utils/apiErrorHandler');
    return createErrorResponse(error, 500, 'PAYMENT_INTENT_ERROR');
  }
}

// Aplicar rate limiting: 10 requisições por minuto por IP
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handlePaymentIntent(nextReq);
}, {
  maxRequests: 10,
  windowMs: 60 * 1000, // 1 minuto
});