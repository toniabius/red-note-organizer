import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import { AppError, RateLimitError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Enhanced error response interface
 */
interface ErrorResponse extends ApiResponse<null> {
  code?: string;
  retryable?: boolean;
  retryAfter?: number;
  requestId?: string;
}

/**
 * Global error handling middleware with enhanced error information
 */
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const requestId = (req as any).requestId || 'unknown';
  
  // Log the error
  logger.error('API Error', error, {
    method: req.method,
    url: req.url,
    body: req.body,
    params: req.params,
    query: req.query
  }, requestId);
  
  let statusCode = 500;
  let errorMessage = 'Internal server error';
  let errorCode: string | undefined;
  let retryable = false;
  let retryAfter: number | undefined;
  
  // Handle custom AppError instances
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    errorMessage = error.message;
    errorCode = error.code;
    retryable = error.retryable;
    
    if (error instanceof RateLimitError) {
      retryAfter = error.retryAfter;
      res.set('Retry-After', retryAfter.toString());
    }
  } else {
    // Handle standard errors
    switch (error.name) {
      case 'ValidationError':
        statusCode = 400;
        errorMessage = error.message;
        errorCode = 'VALIDATION_ERROR';
        break;
      case 'CastError':
        statusCode = 400;
        errorMessage = 'Invalid data format';
        errorCode = 'INVALID_FORMAT';
        break;
      case 'MongoError':
      case 'DatabaseError':
        statusCode = 500;
        errorMessage = 'Database operation failed';
        errorCode = 'DATABASE_ERROR';
        retryable = true;
        break;
      default:
        // Keep default values
        break;
    }
  }
  
  const response: ErrorResponse = {
    success: false,
    error: errorMessage,
    code: errorCode,
    retryable,
    retryAfter,
    requestId,
    details: process.env.NODE_ENV === 'development' ? error.stack : undefined
  };
  
  res.status(statusCode).json(response);
};

/**
 * Request ID middleware for tracking requests
 */
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  (req as any).requestId = requestId;
  res.set('X-Request-ID', requestId);
  next();
};

/**
 * Async error wrapper for route handlers with request tracking
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = (req as any).requestId;
    Promise.resolve(fn(req, res, next)).catch((error: Error) => {
      // Attach request ID to error for logging
      (error as any).requestId = requestId;
      next(error);
    });
  };
};