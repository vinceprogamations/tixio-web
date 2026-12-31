import { NextResponse } from 'next/server';
import { emailConfigured, type EmailResult } from '@/lib/email';
import { retryPending, runAutomations, sendPromotions, sendReminders } from '@/lib/notifications';
import { createErrorResponse } from '@/utils/apiErrorHandler';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const count = (results: EmailResult[]) =>
  results.reduce<Record<string, number>>((total, result) => ({ ...total, [result]: (total[result] ?? 0) + 1 }), {});

/** Chamada uma vez por dia pelo agendador da Vercel (vercel.json), que envia o CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }
  try {
    // Comprovantes e lembretes primeiro: o limite diário do plano gratuito é baixo
    const retried = await retryPending();
    const reminders = count(await sendReminders());
    const automations = count(await runAutomations());
    const promotions = count(await sendPromotions());
    return NextResponse.json({ configured: emailConfigured(), retried, reminders, automations, promotions });
  } catch (error) {
    return createErrorResponse(error, 500, 'CRON_ERROR');
  }
}
