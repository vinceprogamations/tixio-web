import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';
import { EventData } from '@/types/event';

interface EventWithId extends EventData {
  id: string;
}

// Função simples de cálculo de similaridade baseada em conteúdo (TF-IDF simplificado)
function calculateSimilarity(event1: EventWithId, event2: EventWithId): number {
  // Criar corpus de features para cada evento
  const features1 = createFeatureCorpus(event1);
  const features2 = createFeatureCorpus(event2);
  
  // Calcular similaridade de cosseno simplificada
  const similarity = cosineSimilarity(features1, features2);
  
  return similarity;
}

function createFeatureCorpus(event: EventWithId): string {
  const parts: string[] = [];
  
  // Preservar origem das features com prefixos
  if (event.eventName) parts.push(`name_${event.eventName.toLowerCase()}`);
  if (event.description) parts.push(event.description.toLowerCase());
  if (event.category) parts.push(`category_${event.category.toLowerCase()}`);
  if (event.categories && Array.isArray(event.categories)) {
    event.categories.forEach((cat: string) => {
      parts.push(`tag_${cat.toLowerCase()}`);
    });
  }
  if (event.location) {
    const city = event.location.split(',')[0]?.trim().toLowerCase();
    if (city) parts.push(`location_${city}`);
  }
  if (event.organizerName) parts.push(`organizer_${event.organizerName.toLowerCase()}`);
  
  return parts.join(' ');
}

function cosineSimilarity(text1: string, text2: string): number {
  const words1 = text1.split(/\s+/).filter(w => w.length > 2);
  const words2 = text2.split(/\s+/).filter(w => w.length > 2);
  
  const allWords = new Set([...words1, ...words2]);
  const vec1: number[] = [];
  const vec2: number[] = [];
  
  allWords.forEach(word => {
    vec1.push(words1.filter(w => w === word).length);
    vec2.push(words2.filter(w => w === word).length);
  });
  
  // Calcular produto escalar
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;
  
  for (let i = 0; i < vec1.length; i++) {
    dotProduct += vec1[i] * vec2[i];
    magnitude1 += vec1[i] * vec1[i];
    magnitude2 += vec2[i] * vec2[i];
  }
  
  magnitude1 = Math.sqrt(magnitude1);
  magnitude2 = Math.sqrt(magnitude2);
  
  if (magnitude1 === 0 || magnitude2 === 0) return 0;
  
  return dotProduct / (magnitude1 * magnitude2);
}

async function handleCalculateSimilarity(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get('eventId');
    const limit = parseInt(searchParams.get('limit') || '5');

    if (!eventId) {
      return NextResponse.json(
        { error: 'eventId é obrigatório' },
        { status: 400 }
      );
    }

    // Buscar evento de referência
    const eventDoc = await getDoc(doc(db, 'events', eventId));
    if (!eventDoc.exists()) {
      return NextResponse.json(
        { error: 'Evento não encontrado' },
        { status: 404 }
      );
    }

    const referenceEvent = { id: eventDoc.id, ...eventDoc.data() } as EventWithId;

    // Buscar todos os eventos ativos (exceto o de referência)
    // Limitar a busca para evitar timeout em muitos eventos
    const eventsQuery = await getDocs(collection(db, 'events'));
    const allEvents = eventsQuery.docs
      .map(d => ({ id: d.id, ...d.data() } as EventWithId))
      .filter((e) => e.id !== eventId && e.active !== false && !(e as { draft?: boolean }).draft)
      .slice(0, 100); // Limitar a 100 eventos para evitar timeout

    // Calcular similaridade para cada evento
    const eventsWithSimilarity = allEvents.map(event => ({
      ...event,
      similarity: calculateSimilarity(referenceEvent, event),
    }));

    // Ordenar por similaridade e pegar os top N
    const recommended = eventsWithSimilarity
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .map(({ similarity, ...event }) => event); // Remover score de similaridade do retorno

    return NextResponse.json({
      success: true,
      recommendations: recommended,
    });

  } catch (error) {
    logger.error('Erro ao calcular similaridade', error, {});
    return createErrorResponse(error, 500, 'SIMILARITY_CALCULATION_ERROR');
  }
}

// Aplicar rate limiting: 30 requisições por minuto por IP
export const GET = withRateLimit(async (req: Request) => {
  const nextReq = req as unknown as NextRequest;
  return handleCalculateSimilarity(nextReq);
}, {
  maxRequests: 30,
  windowMs: 60 * 1000, // 1 minuto
});

