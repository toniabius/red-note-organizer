import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';

/**
 * Validation middleware for request parameters
 */
export const validateRequired = (fields: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const missing: string[] = [];
    
    for (const field of fields) {
      if (!req.body[field] && req.body[field] !== 0 && req.body[field] !== false) {
        missing.push(field);
      }
    }
    
    if (missing.length > 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: `Missing required fields: ${missing.join(', ')}`
      };
      return res.status(400).json(response);
    }
    
    next();
  };
};

/**
 * Validation middleware for pagination parameters
 */
export const validatePagination = (req: Request, res: Response, next: NextFunction) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  
  if (page < 1) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Page number must be greater than 0'
    };
    return res.status(400).json(response);
  }
  
  if (limit < 1 || limit > 100) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Limit must be between 1 and 100'
    };
    return res.status(400).json(response);
  }
  
  req.query.page = page.toString();
  req.query.limit = limit.toString();
  
  next();
};

/**
 * Validation middleware for date parameters
 */
export const validateDateRange = (req: Request, res: Response, next: NextFunction) => {
  const { startDate, endDate } = req.query;
  
  if (startDate && isNaN(Date.parse(startDate as string))) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Invalid start date format'
    };
    return res.status(400).json(response);
  }
  
  if (endDate && isNaN(Date.parse(endDate as string))) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Invalid end date format'
    };
    return res.status(400).json(response);
  }
  
  if (startDate && endDate) {
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    
    if (start > end) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Start date must be before end date'
      };
      return res.status(400).json(response);
    }
  }
  
  next();
};

/**
 * Validation middleware for UUID parameters
 */
export const validateUUID = (paramName: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const value = req.params[paramName];
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    
    if (!value || !uuidRegex.test(value)) {
      const response: ApiResponse<null> = {
        success: false,
        error: `Invalid ${paramName} format`
      };
      return res.status(400).json(response);
    }
    
    next();
  };
};