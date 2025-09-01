/**
 * Custom error classes for better error handling and user feedback
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;
  public readonly retryable: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    code?: string,
    retryable: boolean = false
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    this.retryable = retryable;
    this.name = this.constructor.name;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, field?: string) {
    super(message, 400, true, field ? `VALIDATION_${field.toUpperCase()}` : 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id '${id}' not found` : `${resource} not found`;
    super(message, 404, true, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, message: string, retryable: boolean = true) {
    super(`${service} error: ${message}`, 503, true, `EXTERNAL_${service.toUpperCase()}_ERROR`, retryable);
    this.name = 'ExternalServiceError';
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, retryable: boolean = false) {
    super(`Database error: ${message}`, 500, true, 'DATABASE_ERROR', retryable);
    this.name = 'DatabaseError';
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfter: number;

  constructor(message: string, retryAfter: number = 60) {
    super(message, 429, true, 'RATE_LIMIT_ERROR', true);
    this.retryAfter = retryAfter;
    this.name = 'RateLimitError';
  }
}

export class ImportError extends AppError {
  public readonly failedItems: number;
  public readonly totalItems: number;

  constructor(message: string, failedItems: number, totalItems: number) {
    super(message, 422, true, 'IMPORT_ERROR', true);
    this.failedItems = failedItems;
    this.totalItems = totalItems;
    this.name = 'ImportError';
  }
}

/**
 * Error codes for client-side handling
 */
export const ERROR_CODES = {
  // Validation errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  VALIDATION_TITLE: 'VALIDATION_TITLE',
  VALIDATION_CONTENT: 'VALIDATION_CONTENT',
  VALIDATION_DATE: 'VALIDATION_DATE',
  
  // Resource errors
  NOT_FOUND: 'NOT_FOUND',
  POST_NOT_FOUND: 'POST_NOT_FOUND',
  CATEGORY_NOT_FOUND: 'CATEGORY_NOT_FOUND',
  
  // External service errors
  EXTERNAL_REDNOTE_ERROR: 'EXTERNAL_REDNOTE_ERROR',
  EXTERNAL_NLP_ERROR: 'EXTERNAL_NLP_ERROR',
  
  // System errors
  DATABASE_ERROR: 'DATABASE_ERROR',
  RATE_LIMIT_ERROR: 'RATE_LIMIT_ERROR',
  IMPORT_ERROR: 'IMPORT_ERROR',
  EXPORT_ERROR: 'EXPORT_ERROR',
  
  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT_ERROR: 'TIMEOUT_ERROR'
} as const;

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];