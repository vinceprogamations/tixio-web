import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { withRateLimit } from '@/utils/rateLimiter';

/** Passa a compra feita sem login para uma conta nova ou, se já houver login, para a conta atual. O código do ingresso prova que a compra é da pessoa. */
async function handleConvertGuest(request: Request) {
  try {
    const { email, password, ticketCode } = await request.json();
    const currentUid = await getRequestUid(request);
    if (typeof email !== 'string' || (!currentUid && typeof password !== 'string') || typeof ticketCode !== 'string' || !ticketCode) {
      return NextResponse.json({ error: 'E-mail, senha e ingresso são obrigatórios' }, { status: 400 });
    }
    if (!currentUid && password.length < 6) {
      return NextResponse.json({ error: 'A senha deve ter pelo menos 6 caracteres' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const found = await adminDb.collection('tickets').where('code', '==', ticketCode).limit(1).get();
    const ticket = found.docs[0]?.data();
    const guestRef = ticket ? adminDb.collection('users').doc(ticket.userUid) : null;
    const guest = guestRef ? (await guestRef.get()).data() : undefined;
    if (!guestRef || !guest || guest.status !== 'guest' || guest.email !== normalizedEmail) {
      return NextResponse.json({ error: 'Compra não encontrada para este e-mail' }, { status: 404 });
    }

    let uid: string;
    try {
      uid = currentUid ?? (await adminAuth.createUser({ email: normalizedEmail, password, displayName: guest.name || undefined })).uid;
    } catch (error) {
      if ((error as { code?: string }).code === 'auth/email-already-exists') {
        return NextResponse.json({ error: 'Este e-mail já tem uma conta. Faça login.' }, { status: 409 });
      }
      throw error;
    }

    const tickets = await adminDb.collection('tickets').where('userUid', '==', guestRef.id).get();
    const batch = adminDb.batch();
    if (!currentUid) {
      batch.set(adminDb.collection('users').doc(uid), {
        ...guest,
        uid,
        status: 'member',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    batch.delete(guestRef);
    tickets.docs.forEach((doc) => batch.update(doc.ref, { userUid: uid }));
    await batch.commit();

    return NextResponse.json({ success: true, message: 'Conta criada com sucesso!', uid });
  } catch (error) {
    return createErrorResponse(error, 500, 'GUEST_CONVERSION_ERROR');
  }
}

export const POST = withRateLimit(handleConvertGuest, { maxRequests: 5, windowMs: 60 * 1000 });
