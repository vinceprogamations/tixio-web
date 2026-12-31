/**
 * Error Tracking Utility
 * Integração básica com Sentry (opcional) ou console logging
 */

interface ErrorContext {
  userId?: string;
  eventId?: string;
  action?: string;
  metadata?: Record<string, any>;
}

class ErrorTracker {
  private initialized = false;
  private sentryDsn: string | null = null;

  init(sentryDsn?: string) {
    if (this.initialized) return;
    
    this.sentryDsn = sentryDsn || null;
    this.initialized = true;

    // Capturar erros não tratados
    if (typeof window !== 'undefined') {
      window.addEventListener('error', (event) => {
        this.captureError(event.error || new Error(event.message), {
          metadata: {
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
          }
        });
      });

      window.addEventListener('unhandledrejection', (event) => {
        this.captureError(event.reason, {
          metadata: {
            type: 'unhandledrejection'
          }
        });
      });
    }
  }

  captureError(error: Error | string, context?: ErrorContext) {
    const errorObj = typeof error === 'string' ? new Error(error) : error;
    
    // Log no console em desenvolvimento
    if (process.env.NODE_ENV === 'development') {
      console.error('Error captured:', errorObj, context);
    }

    // Se Sentry estiver configurado, enviar para lá
    if (this.sentryDsn && typeof window !== 'undefined') {
      // Aqui você pode integrar com @sentry/nextjs
      // Por enquanto, apenas log
      console.warn('Sentry DSN configurado, mas integração não implementada. Instale @sentry/nextjs');
    }

    // Enviar para API própria (opcional)
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
      try {
        fetch('/api/log-error/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: errorObj.message,
            stack: errorObj.stack,
            ...context,
          }),
        }).catch(() => {
          // Ignorar erros de logging
        });
      } catch {
        // Ignorar erros
      }
    }
  }

  captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info', context?: ErrorContext) {
    if (process.env.NODE_ENV === 'development') {
      console[level === 'error' ? 'error' : level === 'warning' ? 'warn' : 'log'](message, context);
    }
  }
}

export const errorTracker = new ErrorTracker();

// Inicializar automaticamente se SENTRY_DSN estiver disponível
if (typeof window !== 'undefined') {
  const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (sentryDsn) {
    errorTracker.init(sentryDsn);
  } else {
    errorTracker.init();
  }
}

