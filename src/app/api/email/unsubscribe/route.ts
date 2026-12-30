import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { validUnsubscribe } from '@/lib/email';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

/** Descadastro dos e-mails promocionais. Só por POST: antivírus de e-mail abrem links sozinhos. */
async function handleUnsubscribe(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const uid = params.get('u') ?? '';
    if (!uid || uid.includes('/') || !validUnsubscribe(uid, params.get('t') ?? '')) {
      return NextResponse.json({ error: 'Link inválido' }, { status: 400 });
    }
    const ref = adminDb.collection('users').doc(uid);
    if ((await ref.get()).exists) await ref.update({ 'preferences.promotionalEmails': false });
    return NextResponse.json({ success: true });
  } catch (error) {
    return createErrorResponse(error, 500, 'UNSUBSCRIBE_ERROR');
  }
}

export const POST = withRateLimit(handleUnsubscribe, { maxRequests: 20, windowMs: 60 * 1000 });
