import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AgeRating } from '@/components/AgeRatingBadge';

interface RecommendationEvent {
  id: string;
  eventName: string;
  category?: string;
  categories?: string[];
  location: string;
  date: string;
  price: number;
  feePercent?: number;
  tickets: number;
  active?: boolean;
  imageUrl?: string;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}

interface UserProfile {
  interests?: string[];
  city?: string;
}

const plain = (text = '') => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Primeiro os eventos dos interesses da pessoa, depois os da cidade dela, e completa com os demais. */
export function pickRecommended<T extends Pick<RecommendationEvent, 'category' | 'categories' | 'location'>>(events: T[], profile: UserProfile, maxResults = 8): T[] {
  const interests = (profile.interests ?? []).map(plain);
  const city = plain(profile.city?.split(',')[0].trim());
  const score = (event: T) => {
    const categories = event.categories?.length ? event.categories : [event.category];
    if (categories.some((category) => interests.includes(plain(category)))) return 0;
    return city && plain(event.location).includes(city) ? 1 : 2;
  };
  return [...events].sort((a, b) => score(a) - score(b)).slice(0, maxResults);
}

/**
 * Buscar eventos populares (mais recentes)
 */
export async function getPopularEvents(maxResults: number = 8): Promise<RecommendationEvent[]> {
  // NOTA: Usar 'active' == true ao invés de '!=' false para evitar necessidade de índice composto
  const eventsQuery = query(
    collection(db, 'events'),
    where('active', '==', true),
    orderBy('createdAt', 'desc'),
    limit(maxResults)
  );

  try {
    const snapshot = await getDocs(eventsQuery);
    // Sem internet o Firestore devolve o cache vazio em vez de dar erro
    if (snapshot.empty && snapshot.metadata.fromCache) throw new Error('Sem conexão com o banco');
    return snapshot.docs
      .filter((doc) => {
        const data = doc.data();
        return data.active !== false && data.draft !== true;
      })
      .map((doc) => {
        const data = doc.data();
        return {
        id: doc.id,
        eventName: data.eventName || '',
        category: data.category,
        categories: data.categories,
        location: data.location || '',
        date: data.date || '',
        price: typeof data.price === 'number' ? data.price : Number(data.price || 0),
        feePercent: Number(data.feePercent || 0),
        tickets: typeof data.tickets === 'number' ? data.tickets : Number(data.tickets || 0),
        active: data.active !== false,
        imageUrl: data.imageUrl,
        ageRating: data.ageRating,
        ageRatingReason: data.ageRatingReason,
      };
    });
  } catch (error) {
    // Quem chama mostra o aviso com "Tentar de novo"
    console.error('Erro ao buscar eventos populares:', error);
    throw error;
  }
}

