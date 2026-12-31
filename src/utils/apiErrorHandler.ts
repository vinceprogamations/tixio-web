import { NextResponse } from 'next/server';
import { logger } from './logger';
import { ErrorHandler } from './errorHandler';

/**
 * Padrão de resposta de erro padronizado para API routes
 */
export interface ApiErrorResponse {
  error: string;
  code?: string;
  status: 'error';
  details?: Record<string, unknown>;
}

/**
 * Cria uma resposta de erro padronizada
 */
export function createErrorResponse(
  error: Error | string | unknown,
  statusCode: number = 500,
  code?: string,
  details?: Record<string, unknown>
): NextResponse<ApiErrorResponse> {
  // Em falha nossa, o detalhe fica só no registro do servidor
  const errorMessage = statusCode >= 500 ? 'Algo deu errado do nosso lado. Tente de novo em instantes.' : ErrorHandler.getErrorMessage(error);
  const errorCode = code || (error instanceof Error && error.name) || 'INTERNAL_ERROR';

  // Log do erro
  logger.error('API Error', error, {
    statusCode,
    code: errorCode,
    ...details,
  });

  return NextResponse.json<ApiErrorResponse>(
    {
      error: errorMessage,
      code: errorCode,
      status: 'error',
      ...(details && { details }),
    },
    { status: statusCode }
  );
}

/**
 * Wrapper para tratar erros em handlers de API routes
 */
export function withErrorHandler<T extends unknown[]>(
  handler: (...args: T) => Promise<NextResponse>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      // Erros conhecidos do Firebase
      if (error && typeof error === 'object' && 'code' in error) {
        const firebaseError = error as { code: string; message?: string };
        
        switch (firebaseError.code) {
          case 'permission-denied':
            return createErrorResponse(error, 403, 'PERMISSION_DENIED');
          case 'not-found':
            return createErrorResponse(error, 404, 'NOT_FOUND');
          case 'already-exists':
            return createErrorResponse(error, 409, 'ALREADY_EXISTS');
          case 'failed-precondition':
            return createErrorResponse(error, 412, 'FAILED_PRECONDITION');
          case 'unauthenticated':
            return createErrorResponse(error, 401, 'UNAUTHENTICATED');
          case 'resource-exhausted':
            return createErrorResponse(error, 429, 'RATE_LIMIT_EXCEEDED');
          default:
            return createErrorResponse(error, 500, 'FIREBASE_ERROR');
        }
      }

      // Erros customizados da aplicação
      if (error instanceof Error) {
        const knownErrors: Record<string, number> = {
          'ALREADY_CHECKED_IN': 409,
          'BILHETE_INVÁLIDO': 404,
          'BILHETE_DE_OUTRO_EVENTO': 403,
          'INSUFFICIENT_TICKETS': 400,
          'EVENT_NOT_ACTIVE': 400,
          'INVALID_TICKET_CODE': 400,
          'TICKET_ALREADY_USED': 409,
          'SESSION_EXPIRED': 401,
        };

        const statusCode = knownErrors[error.message] || 500;
        return createErrorResponse(error, statusCode, error.message);
      }

      // Erro genérico
      return createErrorResponse(error, 500, 'INTERNAL_ERROR');
    }
  };
}

