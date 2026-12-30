import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { canSeeProfile } from '@/lib/public-profile';
import { getRequestUid } from '@/lib/request-auth';
import { createErrorResponse } from '@/utils/apiErrorHandler';

/** Perfil público de um cliente. Só sai daqui o que a pessoa deixou visível. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = (await adminDb.collection('users').doc(id).get()).data();
    if (!user || user.type === 'company' || user.status === 'guest' || !(await canSeeProfile(id, user, await getRequestUid(request)))) {
      return NextResponse.json({ error: 'Perfil não encontrado ou privado' }, { status: 404 });
    }
    const reviews = await adminDb.collection('reviews').where('userUid', '==', id).get();
    return NextResponse.json({
      name: user.name ?? null,
      photoURL: user.photoURL ?? null,
      city: user.city ?? null,
      memberSince: user.createdAt?.toDate?.().getFullYear() ?? null,
      email: user.preferences?.showEmail === true ? user.email ?? null : null,
      reviews: reviews.docs
        .map((doc) => doc.data())
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        .slice(0, 20)
        .map(({ eventId, eventName, rating, comment }) => ({ eventId, eventName, rating, comment: comment ?? null })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return createErrorResponse(error, 500, 'PROFILE_FETCH_ERROR');
  }
}
