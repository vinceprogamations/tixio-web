import { NextResponse } from 'next/server';
import { logger } from '@/utils/logger';
import { withRateLimit } from '@/utils/rateLimiter';

async function handleLogError(request: Request) {
  try {
    const body = await request.json();
    const { message, stack, userId, eventId, action, metadata } = body;

    // Log do erro
    logger.error('Client Error', new Error(String(message).slice(0, 500)), {
      stack: String(stack ?? '').slice(0, 2000),
      userId,
      eventId,
      action,
      metadata,
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    });

    // Aqui você pode salvar no Firestore, enviar para Sentry, etc.
    // Por enquanto, apenas log

    return NextResponse.json({ success: true });
  } catch (error) {
    // Não falhar se o logging falhar
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

export const POST = withRateLimit(handleLogError, { maxRequests: 20, windowMs: 60 * 1000 });
