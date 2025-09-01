import { Request, Response, NextFunction } from 'express';
import { validateRequired, validatePagination, validateDateRange } from '../validation';

describe('Validation Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      body: {},
      query: {},
      params: {}
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    mockNext = jest.fn();
  });

  describe('validateRequired', () => {
    it('should pass validation when all required fields are present', () => {
      mockRequest.body = {
        name: 'Test',
        email: 'test@example.com',
        age: 25
      };

      const middleware = validateRequired(['name', 'email']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should fail validation when required fields are missing', () => {
      mockRequest.body = {
        name: 'Test'
        // email is missing
      };

      const middleware = validateRequired(['name', 'email']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Missing required fields: email'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fail validation when required fields are null or undefined', () => {
      mockRequest.body = {
        name: 'Test',
        email: null,
        description: undefined
      };

      const middleware = validateRequired(['name', 'email', 'description']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Missing required fields: email, description'
      });
    });

    it('should fail validation when required fields are empty strings', () => {
      mockRequest.body = {
        name: '',
        email: 'test@example.com'
      };

      const middleware = validateRequired(['name', 'email']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Missing required fields: name'
      });
    });

    it('should accept zero as a valid value', () => {
      mockRequest.body = {
        name: 'Test',
        count: 0
      };

      const middleware = validateRequired(['name', 'count']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should accept false as a valid value', () => {
      mockRequest.body = {
        name: 'Test',
        isActive: false
      };

      const middleware = validateRequired(['name', 'isActive']);
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('validatePagination', () => {
    it('should pass with valid pagination parameters', () => {
      mockRequest.query = {
        page: '2',
        limit: '10'
      };

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should pass with default values when parameters are missing', () => {
      mockRequest.query = {};

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should fail with invalid page parameter', () => {
      mockRequest.query = {
        page: '0',
        limit: '10'
      };

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Page number must be greater than 0'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fail with invalid limit parameter', () => {
      mockRequest.query = {
        page: '1',
        limit: '0'
      };

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Limit must be between 1 and 100'
      });
    });

    it('should fail with limit exceeding maximum', () => {
      mockRequest.query = {
        page: '1',
        limit: '150'
      };

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Limit must be between 1 and 100'
      });
    });

    it('should pass with non-numeric parameters (uses defaults)', () => {
      mockRequest.query = {
        page: 'abc',
        limit: '10'
      };

      validatePagination(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });

  describe('validateDateRange', () => {
    it('should pass with valid date range', () => {
      mockRequest.query = {
        startDate: '2024-01-01',
        endDate: '2024-01-31'
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should pass when both dates are missing (optional)', () => {
      mockRequest.query = {};

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should fail with invalid date format', () => {
      mockRequest.query = {
        startDate: 'invalid-date',
        endDate: '2024-01-31'
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid start date format'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should fail when start date is after end date', () => {
      mockRequest.query = {
        startDate: '2024-01-31',
        endDate: '2024-01-01'
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Start date must be before end date'
      });
    });

    it('should pass when start date equals end date', () => {
      mockRequest.query = {
        startDate: '2024-01-15',
        endDate: '2024-01-15'
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should pass with large date ranges (no max limit in implementation)', () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31'); // More than 365 days

      mockRequest.query = {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0]
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should handle ISO datetime strings', () => {
      mockRequest.query = {
        startDate: '2024-01-01T00:00:00.000Z',
        endDate: '2024-01-31T23:59:59.999Z'
      };

      validateDateRange(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });
  });
});