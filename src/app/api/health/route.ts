import { NextResponse } from 'next/server';
import { withRateLimit } from '@/utils/rateLimiter';
import { db } from '@/lib/firebase';
import { collection, getDocsFromServer, query, limit } from 'firebase/firestore';

/**
 * Health Check Endpoint
 * Retorna status dos serviços críticos
 */
// Sem isto a resposta era a da hora da compilação, mesmo com o banco fora do ar
export const dynamic = 'force-dynamic';

async function checkHealth() {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
      stripe: 'unknown',
    },
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
  };

  try {
    // Verificar conexão com Firestore
    try {
      // getDocs devolveria uma lista vazia do cache com o banco fora do ar, sem erro
      await getDocsFromServer(query(collection(db, 'events'), limit(1)));
      health.services.database = 'healthy';
    } catch {
      health.services.database = 'unhealthy';
      health.status = 'degraded';
    }

    // Verificar Stripe (verificar se a chave está configurada)
    if (process.env.STRIPE_SECRET_KEY) {
      health.services.stripe = 'configured';
    } else {
      health.services.stripe = 'not_configured';
      health.status = 'degraded';
    }
  } catch {
    health.status = 'unhealthy';
    return NextResponse.json(health, { status: 503 });
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  return NextResponse.json(health, { status: statusCode });
}

export const GET = withRateLimit(checkHealth, { maxRequests: 30, windowMs: 60 * 1000 });
