import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { inBackground, notifyEventChange } from '@/lib/notifications';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';

export const maxDuration = 60;

const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 300) : undefined);

/** O painel chama depois de salvar uma nova data ou local. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const uid = await getRequestUid(request);
    const event = (await adminDb.collection('events').doc(id).get()).data();
    if (!uid || event?.organizerUid !== uid) return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });

    const { date, location } = await request.json();
    inBackground(() => notifyEventChange(id, { date: text(date), location: text(location) }));
    return NextResponse.json({ success: true }, { status: 202 });
  } catch (error) {
    return createErrorResponse(error, 500, 'EVENT_NOTICE_ERROR');
  }
}
