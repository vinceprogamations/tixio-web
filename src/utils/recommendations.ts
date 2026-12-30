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
  tickets?: number;
  active?: boolean;
  imageUrl?: string;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}

interface UserProfile {
  interests?: string[];
  city?: string;
}

/**
 * FASE 4: Função de recomendação baseada em interesses e cidade
 */
export async function getRecommendedEvents(
  userProfile: UserProfile | null,
  maxResults: number = 8
): Promise<RecommendationEvent[]> {
  if (!userProfile || (!userProfile.interests && !userProfile.city)) {
    // Se não tiver perfil, retornar eventos populares
    return getPopularEvents(maxResults);
  }

  const recommended: RecommendationEvent[] = [];
  const seenIds = new Set<string>();

  // 1. Eventos por interesses (categorias)
  if (userProfile.interests && userProfile.interests.length > 0) {
    for (const interest of userProfile.interests.slice(0, 3)) {
      // Buscar eventos da categoria
      // NOTA: Usar 'active' == true ao invés de '!=' false para evitar necessidade de índice composto
      const categoryQuery = query(
        collection(db, 'events'),
        where('category', '==', interest),
        where('active', '==', true),
        orderBy('createdAt', 'desc'),
        limit(3)
      );

      try {
        const snapshot = await getDocs(categoryQuery);
        snapshot.docs.forEach((doc) => {
          const data = doc.data();
          if (!seenIds.has(doc.id) && data.active !== false && data.draft !== true) {
            recommended.push({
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
            });
            seenIds.add(doc.id);
          }
        });
      } catch (error) {
        console.error(`Erro ao buscar eventos de ${interest}:`, error);
      }
    }
  }

  // 2. Eventos por cidade (se tiver)
  if (userProfile.city && recommended.length < maxResults) {
    const cityName = userProfile.city.split(',')[0].trim(); // Pegar apenas o nome da cidade
    
    // Buscar eventos que contenham a cidade no local
    // NOTA: Usar 'active' == true ao invés de '!=' false para evitar necessidade de índice composto
    const allEventsQuery = query(
      collection(db, 'events'),
      where('active', '==', true),
      orderBy('createdAt', 'desc'),
      limit(20) // Buscar mais para filtrar depois
    );

    try {
      const snapshot = await getDocs(allEventsQuery);
      snapshot.docs.forEach((doc) => {
        if (recommended.length >= maxResults) return;
        
        const data = doc.data();
        const location = (data.location || '').toLowerCase();
        const cityLower = cityName.toLowerCase();

        if (
          !seenIds.has(doc.id) &&
          data.active !== false &&
          data.draft !== true &&
          location.includes(cityLower)
        ) {
          recommended.push({
            id: doc.id,
            eventName: data.eventName || '',
            category: data.category,
            categories: data.categories,
            location: data.location || '',
            date: data.date || '',
            price: typeof data.price === 'number' ? data.price : Number(data.price || 0),
            feePercent: Number(data.feePercent || 0),
            active: data.active !== false,
            imageUrl: data.imageUrl,
            ageRating: data.ageRating,
            ageRatingReason: data.ageRatingReason,
          });
          seenIds.add(doc.id);
        }
      });
    } catch (error) {
      console.error('Erro ao buscar eventos por cidade:', error);
    }
  }

  // 3. Se ainda não tiver o suficiente, completar com eventos populares
  if (recommended.length < maxResults) {
    const popular = await getPopularEvents(maxResults - recommended.length);
    popular.forEach((event) => {
      if (!seenIds.has(event.id) && recommended.length < maxResults) {
        recommended.push(event);
        seenIds.add(event.id);
      }
    });
  }

  return recommended.slice(0, maxResults);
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

