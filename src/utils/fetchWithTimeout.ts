/**
 * Fetch com timeout e retry para conexões instáveis
 * Resolve problemas de VPN e conexões lentas
 */

interface FetchWithTimeoutOptions extends RequestInit {
  timeout?: number; // Timeout em ms (padrão: 10s)
  retries?: number; // Número de tentativas (padrão: 2)
  retryDelay?: number; // Delay entre tentativas em ms (padrão: 1000)
}

/**
 * Fetch com timeout configurável
 */
export async function fetchWithTimeout(
  url: string,
  options: FetchWithTimeoutOptions = {}
): Promise<Response> {
  const {
    timeout = 10000, // 10 segundos padrão
    retries = 2,
    retryDelay = 1000,
    ...fetchOptions
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Criar AbortController para timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      try {
        const response = await fetch(url, {
          ...fetchOptions,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        return response;
      } catch (error: any) {
        clearTimeout(timeoutId);

        // Se foi abortado por timeout
        if (error.name === 'AbortError') {
          throw new Error(`Request timeout após ${timeout}ms`);
        }

        throw error;
      }
    } catch (error: any) {
      lastError = error as Error;

      // Se não for erro de rede/conexão, não retry
      if (
        !error.message?.includes('timeout') &&
        !error.message?.includes('network') &&
        !error.message?.includes('fetch') &&
        !error.message?.includes('ECONNREFUSED') &&
        !error.message?.includes('ENOTFOUND') &&
        error.name !== 'AbortError'
      ) {
        throw error;
      }

      // Se ainda há tentativas, aguardar e tentar novamente
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay * (attempt + 1)));
        continue;
      }

      // Última tentativa falhou
      throw new Error(
        `Falha na conexão após ${retries + 1} tentativas: ${error.message || 'Erro desconhecido'}`
      );
    }
  }

  throw lastError || new Error('Erro desconhecido na requisição');
}

/**
 * Verifica se o erro é relacionado a conexão/rede
 */
export function isConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const message = error.message.toLowerCase();
  const connectionErrors = [
    'timeout',
    'network',
    'fetch',
    'econnrefused',
    'enotfound',
    'econnreset',
    'etimedout',
    'abort',
    'failed to fetch',
  ];

  return connectionErrors.some((err) => message.includes(err));
}

