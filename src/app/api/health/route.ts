import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, limit } from 'firebase/firestore';

/**
 * Health Check Endpoint
 * Retorna status dos serviços críticos
 */
export const revalidate = 60; // Revalidar a cada 60 segundos

export async function GET() {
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
      await getDocs(query(collection(db, 'events'), limit(1)));
      health.services.database = 'healthy';
    } catch (dbError) {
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
  } catch (error) {
    health.status = 'unhealthy';
    return NextResponse.json(health, { status: 503 });
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  return NextResponse.json(health, { status: statusCode });
}

