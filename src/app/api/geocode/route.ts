import { NextResponse } from "next/server";
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

async function handleGeocode(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const address = searchParams.get("address");
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");

    let url = "";
    if (address) {
      url = `${NOMINATIM_BASE}/search?format=json&q=${encodeURIComponent(address)}&addressdetails=1&limit=1`;
    } else if (lat && lon) {
      url = `${NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`;
    } else {
      return NextResponse.json(
        { error: "Parâmetros inválidos. Use ?address=... ou ?lat=...&lon=..." },
        { status: 400 }
      );
    }

    // Usar fetch com timeout para evitar travamentos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "TixioApp/1.0 (contact@tixio.com)" },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Erro Nominatim: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return NextResponse.json(data);
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw new Error('Timeout na requisição de geocodificação. Verifique sua conexão.');
      }
      
      throw error;
    }
  } catch (error) {
    logger.error("Erro na API de geocodificação", error, {});
    return createErrorResponse(error, 500, 'GEOCODE_ERROR');
  }
}

// Aplicar rate limiting: 20 requisições por minuto por IP
export const GET = withRateLimit(async (req: Request) => {
  return handleGeocode(req);
}, {
  maxRequests: 20,
  windowMs: 60 * 1000, // 1 minuto
});


