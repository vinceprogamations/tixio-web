import { NextResponse } from 'next/server';
import { loadOrder, OrderError } from '@/lib/orders';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

async function handleValidateCoupon(request: Request) {
  try {
    const body = await request.json();
    if (typeof body.couponCode !== 'string' || !body.couponCode.trim()) {
      return NextResponse.json({ error: 'Código do cupom é obrigatório' }, { status: 400 });
    }
    const order = await loadOrder(body);
    return NextResponse.json({ success: true, discount: order.discount / 100 });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return createErrorResponse(error, 500, 'COUPON_VALIDATION_ERROR');
  }
}

export const POST = withRateLimit(handleValidateCoupon, { maxRequests: 20, windowMs: 60 * 1000 });
