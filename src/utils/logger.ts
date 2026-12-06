import { env } from '../config/environment';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogPayload {
  message: string;
  severity: string;
  timestamp: string;
  context?: string;
  metadata?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private formatLog(level: LogLevel, message: string, metadata?: Record<string, unknown>, err?: Error): string {
    const payload: LogPayload = {
      message,
      severity: level.toUpperCase(),
      timestamp: new Date().toISOString(),
      metadata,
    };

    if (err) {
      payload.error = {
        name: err.name,
        message: err.message,
        stack: err.stack,
      };
    }

    if (env.NODE_ENV === 'production') {
      // Structured JSON format for Google Cloud Logging
      return JSON.stringify(payload);
    }

    // Human-readable format for local dev & testing
    const metaStr = metadata ? ` | ${JSON.stringify(metadata)}` : '';
    const errStr = err ? ` | Error: ${err.message}` : '';
    return `[${payload.timestamp}] [${payload.severity}] ${message}${metaStr}${errStr}`;
  }

  public debug(message: string, metadata?: Record<string, unknown>): void {
    if (env.LOG_LEVEL === 'debug') {
      console.debug(this.formatLog('debug', message, metadata));
    }
  }

  public info(message: string, metadata?: Record<string, unknown>): void {
    if (env.LOG_LEVEL === 'debug' || env.LOG_LEVEL === 'info') {
      console.info(this.formatLog('info', message, metadata));
    }
  }

  public warn(message: string, metadata?: Record<string, unknown>, err?: Error): void {
    if (env.LOG_LEVEL !== 'error') {
      console.warn(this.formatLog('warn', message, metadata, err));
    }
  }

  public error(message: string, err?: Error, metadata?: Record<string, unknown>): void {
    console.error(this.formatLog('error', message, metadata, err));
  }
}

export const logger = new Logger();
