/**
 * Rate Limiter simples em memória
 * Para produção, considere usar Redis ou um serviço dedicado
 */

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

class RateLimiter {
  private store: RateLimitStore = {};
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Limpar entradas expiradas a cada minuto
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      Object.keys(this.store).forEach(key => {
        if (this.store[key].resetTime < now) {
          delete this.store[key];
        }
      });
    }, 60000); // 1 minuto
  }

  /**
   * Verifica se uma requisição está dentro do limite
   * @param identifier - Identificador único (IP, userId, etc)
   * @param maxRequests - Número máximo de requisições
   * @param windowMs - Janela de tempo em milissegundos
   * @returns { allowed: boolean, remaining: number, resetTime: number }
   */
  check(
    identifier: string,
    maxRequests: number,
    windowMs: number
  ): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now();
    const key = identifier;

    if (!this.store[key] || this.store[key].resetTime < now) {
      // Nova janela
      this.store[key] = {
        count: 1,
        resetTime: now + windowMs,
      };
      return {
        allowed: true,
        remaining: maxRequests - 1,
        resetTime: now + windowMs,
      };
    }

    // Janela existente
    if (this.store[key].count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: this.store[key].resetTime,
      };
    }

    this.store[key].count++;
    return {
      allowed: true,
      remaining: maxRequests - this.store[key].count,
      resetTime: this.store[key].resetTime,
    };
  }

  destroy() {
    clearInterval(this.cleanupInterval);
  }
}

// Instância singleton
export const rateLimiter = new RateLimiter();

/**
 * Middleware helper para rate limiting em API routes
 */
export function withRateLimit(
  handler: (req: Request) => Promise<Response>,
  options: {
    maxRequests: number;
    windowMs: number;
    getIdentifier?: (req: Request) => string;
  }
) {
  return async (req: Request): Promise<Response> => {
    const client =
      options.getIdentifier?.(req) ||
      req.headers.get('x-forwarded-for')?.split(',')[0] ||
      req.headers.get('x-real-ip') ||
      'unknown';
    // Cada rota tem a própria contagem
    const identifier = `${new URL(req.url).pathname}|${client}`;

    const result = rateLimiter.check(
      identifier,
      options.maxRequests,
      options.windowMs
    );

    if (!result.allowed) {
      return new Response(
        JSON.stringify({
          error: 'Muitas requisições. Tente novamente mais tarde.',
          retryAfter: Math.ceil((result.resetTime - Date.now()) / 1000),
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Limit': options.maxRequests.toString(),
            'X-RateLimit-Remaining': result.remaining.toString(),
            'X-RateLimit-Reset': result.resetTime.toString(),
            'Retry-After': Math.ceil((result.resetTime - Date.now()) / 1000).toString(),
          },
        }
      );
    }

    // Adicionar headers de rate limit na resposta
    const response = await handler(req);
    const headers = new Headers(response.headers);
    headers.set('X-RateLimit-Limit', options.maxRequests.toString());
    headers.set('X-RateLimit-Remaining', result.remaining.toString());
    headers.set('X-RateLimit-Reset', result.resetTime.toString());

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}

