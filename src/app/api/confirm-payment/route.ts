import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, runTransaction, collection, addDoc, serverTimestamp, increment, getDoc, setDoc, query, where, getDocs } from 'firebase/firestore';
import Stripe from 'stripe';
import { retryWithBackoff } from '@/utils/performance';
import { logger } from '@/utils/logger';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('Missing STRIPE_SECRET_KEY environment variable');
  }
  return new Stripe(secretKey, {
    apiVersion: '2024-06-20',
  });
}

async function handleConfirmPayment(request: NextRequest) {
  try {
    const { paymentIntentId, userUid, buyerName, buyerEmail, buyerCpf, promoterLinkCode } = await request.json();

    if (!paymentIntentId) {
      return NextResponse.json(
        { error: 'Payment Intent ID é obrigatório' },
        { status: 400 }
      );
    }

    // FASE 1: userUid agora é opcional (guest checkout)
    if (!buyerEmail) {
      return NextResponse.json(
        { error: 'Email do comprador é obrigatório' },
        { status: 400 }
      );
    }

    // Verificar o status do pagamento no Stripe (com retry e timeout)
    const stripe = getStripe();
    const paymentIntent = await retryWithBackoff(
      () => stripe.paymentIntents.retrieve(paymentIntentId),
      3, // 3 tentativas
      1000, // 1 segundo inicial
      15000 // 15s timeout por tentativa
    );

    if (paymentIntent.status !== 'succeeded') {
      return NextResponse.json(
        { error: 'Pagamento não foi concluído com sucesso' },
        { status: 400 }
      );
    }

    const { eventId, quantity, organizerUid, couponId, unitPrice, discount } = paymentIntent.metadata;

    // FASE 1: Criar ou encontrar usuário (guest ou member)
    let finalUserUid = userUid;
    
    if (!finalUserUid && buyerEmail) {
      // Buscar usuário existente por email
      const usersQuery = query(
        collection(db, 'users'),
        where('email', '==', buyerEmail.toLowerCase().trim())
      );
      const usersSnapshot = await getDocs(usersQuery);
      
      if (!usersSnapshot.empty) {
        // Usuário já existe
        const existingUser = usersSnapshot.docs[0];
        finalUserUid = existingUser.id;
        const userData = existingUser.data();
        
        // Se for guest, manter como guest (será convertido depois se quiser)
        // Se for member, usar o uid do Firebase Auth
        if (userData.status === 'member' && userData.uid) {
          finalUserUid = userData.uid;
        }
      } else {
        // Criar novo usuário guest
        const guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        await setDoc(doc(db, 'users', guestId), {
          email: buyerEmail.toLowerCase().trim(),
          name: buyerName || '',
          status: 'guest',
          createdAt: serverTimestamp(),
          type: 'person',
        });
        finalUserUid = guestId;
        logger.info('Guest user created', 'confirm-payment', { guestId, email: buyerEmail });
      }
    }

    // Processar a compra no Firestore
    const result = await runTransaction(db, async (trx) => {
      // PRIMEIRO: Executar TODAS as leituras antes de qualquer escrita
      const eventRef = doc(db, 'events', eventId);
      const eventSnap = await trx.get(eventRef);
      
      if (!eventSnap.exists()) {
        throw new Error('Evento não encontrado');
      }

      const eventData = eventSnap.data();
      const availableTickets = typeof eventData.tickets === 'number' ? eventData.tickets : Number(eventData.tickets || 0);
      const requestedQuantity = parseInt(quantity);

      if (availableTickets < requestedQuantity) {
        throw new Error('Quantidade de tickets indisponível');
      }

      // Ler o cupom se foi usado (ANTES de qualquer escrita)
      let couponRef = null;
      let couponSnap = null;
      if (couponId) {
        couponRef = doc(db, 'cupons', couponId);
        couponSnap = await trx.get(couponRef);
      }

      // SEGUNDO: Executar TODAS as escritas após todas as leituras
      // Atualizar estoque do evento
      trx.update(eventRef, { 
        tickets: availableTickets - requestedQuantity 
      });

      // Incrementar uso do cupom se foi usado
      if (couponId && couponRef && couponSnap && couponSnap.exists()) {
        trx.update(couponRef, {
          usos: increment(1),
        });
      }

      return { eventData, requestedQuantity };
    });

    // Criar documento de ticket do usuário
    const code = crypto.randomUUID ? crypto.randomUUID() : `${eventId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    
    // Calcular preço total pago (unitPrice * quantity - discount)
    const unitPriceNum = parseFloat(unitPrice || '0');
    const quantityNum = result.requestedQuantity;
    const discountNum = parseFloat(discount || '0');
    const totalPrice = (unitPriceNum * quantityNum) - discountNum;
    
    await addDoc(collection(db, 'tickets'), {
      userUid: finalUserUid, // Usa o uid final (guest ou member)
      eventId,
      organizerUid,
      quantity: quantityNum,
      price: totalPrice, // Preço total pago (já com desconto aplicado)
      unitPrice: unitPriceNum, // Preço unitário para referência
      discount: discountNum, // Desconto aplicado
      code,
      paymentIntentId,
      status: 'ativo',
      createdAt: serverTimestamp(),
      // Dados do comprador para o PDF e lista de participantes
      buyerName: buyerName || null,
      buyerEmail: buyerEmail || null,
      buyerCpf: buyerCpf || null,
      // Rastreamento de promoter/afiliado
      promoterLinkCode: promoterLinkCode || null,
    });

    return NextResponse.json({
      success: true,
      message: 'Compra realizada com sucesso!',
      ticketCode: code,
    });

  } catch (error) {
    const { createErrorResponse } = require('@/utils/apiErrorHandler');
    return createErrorResponse(error, 500, 'PAYMENT_CONFIRMATION_ERROR');
  }
}

// Aplicar rate limiting: 5 requisições por minuto por IP (pagamentos são críticos)
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleConfirmPayment(nextReq);
}, {
  maxRequests: 5,
  windowMs: 60 * 1000, // 1 minuto
});