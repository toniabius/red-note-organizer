/**
 * Logging utility for error tracking and debugging
 */

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  error?: Error;
  requestId?: string;
}

class Logger {
  private logLevel: LogLevel;
  private logs: LogEntry[] = [];
  private maxLogs: number = 1000;

  constructor(logLevel: LogLevel = LogLevel.INFO) {
    this.logLevel = logLevel;
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.logLevel;
  }

  private createLogEntry(
    level: LogLevel,
    message: string,
    context?: Record<string, any>,
    error?: Error,
    requestId?: string
  ): LogEntry {
    return {
      timestamp: new Date(),
      level,
      message,
      context,
      error,
      requestId
    };
  }

  private addLog(entry: LogEntry): void {
    this.logs.push(entry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
    
    // Console output
    const levelName = LogLevel[entry.level];
    const timestamp = entry.timestamp.toISOString();
    const contextStr = entry.context ? ` | Context: ${JSON.stringify(entry.context)}` : '';
    const requestStr = entry.requestId ? ` | Request: ${entry.requestId}` : '';
    
    console.log(`[${timestamp}] ${levelName}: ${entry.message}${contextStr}${requestStr}`);
    
    if (entry.error) {
      console.error('Error details:', entry.error);
    }
  }

  error(message: string, error?: Error, context?: Record<string, any>, requestId?: string): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      this.addLog(this.createLogEntry(LogLevel.ERROR, message, context, error, requestId));
    }
  }

  warn(message: string, context?: Record<string, any>, requestId?: string): void {
    if (this.shouldLog(LogLevel.WARN)) {
      this.addLog(this.createLogEntry(LogLevel.WARN, message, context, undefined, requestId));
    }
  }

  info(message: string, context?: Record<string, any>, requestId?: string): void {
    if (this.shouldLog(LogLevel.INFO)) {
      this.addLog(this.createLogEntry(LogLevel.INFO, message, context, undefined, requestId));
    }
  }

  debug(message: string, context?: Record<string, any>, requestId?: string): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      this.addLog(this.createLogEntry(LogLevel.DEBUG, message, context, undefined, requestId));
    }
  }

  /**
   * Get recent logs for debugging
   */
  getRecentLogs(count: number = 50): LogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Get logs by level
   */
  getLogsByLevel(level: LogLevel): LogEntry[] {
    return this.logs.filter(log => log.level === level);
  }

  /**
   * Get logs for a specific request
   */
  getLogsByRequestId(requestId: string): LogEntry[] {
    return this.logs.filter(log => log.requestId === requestId);
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Set log level
   */
  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  /**
   * Export logs as JSON
   */
  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

// Create singleton logger instance
export const logger = new Logger(
  process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO
);

/**
 * Request ID middleware for tracking requests
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Log operation with timing
 */
export async function logOperation<T>(
  operationName: string,
  operation: () => Promise<T>,
  context?: Record<string, any>,
  requestId?: string
): Promise<T> {
  const startTime = Date.now();
  logger.info(`Starting operation: ${operationName}`, context, requestId);
  
  try {
    const result = await operation();
    const duration = Date.now() - startTime;
    logger.info(`Operation completed: ${operationName}`, { ...context, duration }, requestId);
    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(
      `Operation failed: ${operationName}`,
      error as Error,
      { ...context, duration },
      requestId
    );
    throw error;
  }
}