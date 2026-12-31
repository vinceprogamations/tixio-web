import { NextResponse } from 'next/server';
import { sendEmail, type EmailResult } from '@/lib/email';
import { testEmail } from '@/lib/email-templates';
import { getAccountEmail, getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

const PROBLEMS: Partial<Record<EmailResult, string>> = {
  not_configured: 'O envio de e-mails ainda não foi ligado neste servidor.',
  skipped: 'Esta é uma conta de demonstração, com um e-mail que não existe. Entre com uma conta sua para testar.',
  failed: 'O serviço de e-mail recusou o envio. Tente de novo mais tarde.',
};

/** Envia um teste só para o e-mail da própria conta. */
async function handleTest(request: Request) {
  try {
    const uid = await getRequestUid(request);
    const address = uid && (await getAccountEmail(uid));
    if (!address) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const result = await sendEmail({ key: `teste_${uid}_${Date.now()}`, to: address, ...testEmail() });
    return result === 'sent'
      ? NextResponse.json({ success: true, address })
      : NextResponse.json({ error: PROBLEMS[result] ?? PROBLEMS.failed }, { status: 503 });
  } catch (error) {
    return createErrorResponse(error, 500, 'EMAIL_TEST_ERROR');
  }
}

export const POST = withRateLimit(handleTest, { maxRequests: 3, windowMs: 60 * 60 * 1000 });
