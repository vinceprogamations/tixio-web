import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { createErrorResponse } from '@/utils/apiErrorHandler';

/** Perfil público do organizador: só nome, foto e descrição. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = (await adminDb.collection('users').doc(id).get()).data();
    if (!user || user.type !== 'company') {
      return NextResponse.json({ error: 'Organizador não encontrado' }, { status: 404 });
    }
    return NextResponse.json({
      name: user.name ?? null,
      photoURL: user.photoURL ?? null,
      description: user.description ?? null,
    });
  } catch (error) {
    return createErrorResponse(error, 500, 'ORGANIZER_FETCH_ERROR');
  }
}
