import { NextResponse } from 'next/server';
import type { DocumentData } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { shortName } from '@/lib/public-profile';
import { createErrorResponse } from '@/utils/apiErrorHandler';

/** Nota média de todas as avaliações, sem dizer de quem são. */
function averageRating(reviews: DocumentData[]) {
  const ratings = reviews.map((review) => Number(review.rating)).filter((rating) => rating >= 1 && rating <= 5);
  return ratings.length ? { average: ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length, count: ratings.length } : null;
}

/** Avaliações recentes. O nome e o link de quem avaliou só aparecem se o perfil for público. */
async function recentReviews(all: DocumentData[]) {
  const reviews = all
    .filter((review) => review.comment)
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 6);
  return Promise.all(reviews.map(async (review) => {
    const author = (await adminDb.collection('users').doc(review.userUid).get()).data();
    const visible = !!author && (author.preferences?.profileVisibility ?? 'public') === 'public';
    return {
      rating: review.rating,
      comment: review.comment,
      eventName: review.eventName ?? null,
      authorName: visible ? shortName(author.name) : 'Cliente Tixio',
      authorPhoto: visible ? author.photoURL ?? null : null,
      authorUid: visible ? review.userUid : null,
    };
  }));
}

/** Perfil público do organizador. Com o perfil privado, aparecem só o nome e a foto. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = (await adminDb.collection('users').doc(id).get()).data();
    if (!user || user.type !== 'company') {
      return NextResponse.json({ error: 'Organizador não encontrado' }, { status: 404 });
    }
    const visible = (user.preferences?.profileVisibility ?? 'public') === 'public';
    const reviews = (await adminDb.collection('reviews').where('organizerUid', '==', id).get()).docs.map((doc) => doc.data());
    const withReviews = visible && new URL(request.url).searchParams.has('reviews');
    return NextResponse.json({
      name: user.name ?? null,
      photoURL: user.photoURL ?? null,
      description: visible ? user.description ?? null : null,
      email: visible && user.preferences?.showEmail === true ? user.email ?? null : null,
      rating: averageRating(reviews),
      ...(withReviews && { reviews: await recentReviews(reviews) }),
    });
  } catch (error) {
    return createErrorResponse(error, 500, 'ORGANIZER_FETCH_ERROR');
  }
}
