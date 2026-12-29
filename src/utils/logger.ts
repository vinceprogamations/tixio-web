/**
 * Sistema de logging centralizado
 * Remove console.logs em produção e fornece interface consistente
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: unknown;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';
  private isProduction = process.env.NODE_ENV === 'production';

  private shouldLog(level: LogLevel): boolean {
    if (this.isDevelopment) return true;
    
    // Em produção, apenas logar warnings e errors
    return level === 'warn' || level === 'error';
  }

  private formatMessage(message: string, context?: LogContext): string {
    if (!context || Object.keys(context).length === 0) {
      return message;
    }
    
    const contextStr = Object.entries(context)
      .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`)
      .join(', ');
    
    return `${message} | ${contextStr}`;
  }

  debug(message: string, context?: LogContext): void {
    if (this.shouldLog('debug')) {
      console.debug(`[DEBUG] ${this.formatMessage(message, context)}`);
    }
  }

  info(message: string, context?: LogContext): void {
    if (this.shouldLog('info')) {
      console.info(`[INFO] ${this.formatMessage(message, context)}`);
    }
  }

  warn(message: string, context?: LogContext): void {
    if (this.shouldLog('warn')) {
      console.warn(`[WARN] ${this.formatMessage(message, context)}`);
    }
    
    // Em produção, enviar warnings para sistema de monitoramento
    if (this.isProduction) {
      this.sendToMonitoring('warn', message, context);
    }
  }

  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    if (this.shouldLog('error')) {
      console.error(`[ERROR] ${this.formatMessage(message, context)}`, error);
    }
    
    // Em produção, sempre enviar erros para sistema de monitoramento
    if (this.isProduction) {
      this.sendToMonitoring('error', message, {
        ...context,
        error: errorMessage,
        stack: errorStack,
      });
    }
  }

  private async sendToMonitoring(level: LogLevel, message: string, context?: LogContext): Promise<void> {
    try {
      // Enviar para API de logging se disponível
      if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_LOG_API_URL) {
        await fetch(`${process.env.NEXT_PUBLIC_LOG_API_URL}/log`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            level,
            message,
            context,
            timestamp: new Date().toISOString(),
            url: window.location.href,
            userAgent: navigator.userAgent,
          }),
        }).catch(() => {
          // Ignorar erros de logging para não criar loop
        });
      }
    } catch {
      // Ignorar erros silenciosamente
    }
  }
}

// Exportar instância singleton
export const logger = new Logger();

// Helper para substituir console.log facilmente
export const log = {
  debug: (message: string, context?: LogContext) => logger.debug(message, context),
  info: (message: string, context?: LogContext) => logger.info(message, context),
  warn: (message: string, context?: LogContext) => logger.warn(message, context),
  error: (message: string, error?: Error | unknown, context?: LogContext) => logger.error(message, error, context),
};
