import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { editEvent, EventEditError } from '@/lib/event-edit';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';

type Context = { params: Promise<{ id: string }> };

/** Roda a alteração em uma transação, só para o dono do evento. */
async function asOwner(request: Request, { params }: Context, change: (id: string, trx: FirebaseFirestore.Transaction, event: FirebaseFirestore.DocumentSnapshot) => Promise<NextResponse>) {
  try {
    const { id } = await params;
    const uid = await getRequestUid(request);
    return await adminDb.runTransaction(async (trx) => {
      const event = await trx.get(adminDb.collection('events').doc(id));
      if (!uid || event.data()?.organizerUid !== uid) return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
      return change(id, trx, event);
    });
  } catch (error) {
    if (error instanceof EventEditError) return NextResponse.json({ error: error.message }, { status: 400 });
    return createErrorResponse(error, 500, 'EVENT_EDIT_ERROR');
  }
}

/** Altera o evento e mantém os tipos de ingresso, que são o que o checkout cobra, de acordo com ele. */
export async function PATCH(request: Request, context: Context) {
  const input = await request.json().catch(() => null);
  return asOwner(request, context, async (_id, trx, event) => {
    if (!input || typeof input !== 'object') throw new EventEditError('Nada para alterar');
    trx.update(event.ref, editEvent(event.data()!, input));
    return NextResponse.json({ success: true });
  });
}

/** Exclui só evento sem venda. Com ingresso vendido, quem comprou ficaria sem entrada nem check-in. */
export async function DELETE(request: Request, context: Context) {
  return asOwner(request, context, async (id, trx, event) => {
    const sold = await trx.get(adminDb.collection('tickets').where('eventId', '==', id).limit(1));
    if (!sold.empty) {
      return NextResponse.json({ error: 'Este evento tem ingressos vendidos. Desative as vendas em vez de excluir.', code: 'HAS_SALES' }, { status: 409 });
    }
    trx.delete(event.ref);
    return NextResponse.json({ success: true });
  });
}
