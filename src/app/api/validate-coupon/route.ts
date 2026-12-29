import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { logger } from '@/utils/logger';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';

async function handleValidateCoupon(request: NextRequest) {
  try {
    const body = await request.json();
    const { code, eventId, userId } = body;

    if (!code || typeof code !== 'string') {
      return NextResponse.json(
        { error: 'Código do cupom é obrigatório' },
        { status: 400 }
      );
    }

    const couponCode = code.trim().toUpperCase();

    // Buscar cupom
    const couponsQuery = query(
      collection(db, 'cupons'),
      where('code', '==', couponCode),
      where('active', '==', true)
    );

    const couponsSnap = await getDocs(couponsQuery);

    if (couponsSnap.empty) {
      logger.warn('Cupom não encontrado', 'API', { code: couponCode });
      return NextResponse.json(
        { success: false, error: 'Cupom não encontrado ou inválido' },
        { status: 404 }
      );
    }

    const coupon = couponsSnap.docs[0].data();
    const couponId = couponsSnap.docs[0].id;

    // Verificar se é específico para um evento
    if (coupon.eventId && coupon.eventId !== eventId) {
      return NextResponse.json(
        { success: false, error: 'Este cupom não é válido para este evento' },
        { status: 403 }
      );
    }

    // Verificar validade
    const now = new Date();
    if (coupon.validFrom) {
      const validFrom = coupon.validFrom.toDate ? coupon.validFrom.toDate() : new Date(coupon.validFrom);
      if (now < validFrom) {
        return NextResponse.json(
          { success: false, error: 'Este cupom ainda não está válido' },
          { status: 403 }
        );
      }
    }

    if (coupon.validUntil) {
      const validUntil = coupon.validUntil.toDate ? coupon.validUntil.toDate() : new Date(coupon.validUntil);
      if (now > validUntil) {
        return NextResponse.json(
          { success: false, error: 'Este cupom expirou' },
          { status: 403 }
        );
      }
    }

    // Verificar limite de uso
    if (coupon.maxUses) {
      // Contar usos (implementar se necessário)
      // Por enquanto, apenas verificar se existe
    }

    // Verificar se usuário já usou (se aplicável)
    if (coupon.oneTimePerUser && userId) {
      // Verificar histórico de uso
      // Implementar se necessário
    }

    logger.info('Cupom validado com sucesso', 'API', { 
      couponId, 
      code: couponCode, 
      discount: coupon.discountPercent || coupon.discountAmount 
    });

    return NextResponse.json({
      success: true,
      coupon: {
        id: couponId,
        code: couponCode,
        discountPercent: coupon.discountPercent || null,
        discountAmount: coupon.discountAmount || null,
        type: coupon.discountPercent ? 'percent' : 'amount',
      },
    });

  } catch (error) {
    logger.error('Erro ao validar cupom', error, {});
    return createErrorResponse(error, 500, 'COUPON_VALIDATION_ERROR');
  }
}

// Aplicar rate limiting: 20 requisições por minuto por IP
export const POST = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleValidateCoupon(nextReq);
}, {
  maxRequests: 20,
  windowMs: 60 * 1000, // 1 minuto
});

