import { gracefulDegradationService } from '../GracefulDegradationService';

describe('GracefulDegradationService', () => {
  beforeEach(() => {
    // Clear service statuses and cache before each test
    gracefulDegradationService.clearCache();
    // Reset all service statuses
    const services = gracefulDegradationService.getServiceStatuses();
    services.forEach(service => {
      gracefulDegradationService.resetServiceStatus(service.name);
    });
  });

  describe('executeWithFallback', () => {
    it('should execute operation successfully on first try', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      const fallback = jest.fn().mockReturnValue('fallback');

      const result = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { fallback }
      );

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
      expect(fallback).not.toHaveBeenCalled();
    });

    it('should use fallback when operation fails', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fallback result');

      const result = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { fallback }
      );

      expect(result).toBe('fallback result');
      expect(operation).toHaveBeenCalledTimes(1);
      expect(fallback).toHaveBeenCalledTimes(1);
    });

    it('should mark service as unavailable after consecutive failures', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fallback');

      // Fail 3 times to mark service as unavailable
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      const statuses = gracefulDegradationService.getServiceStatuses();
      const testServiceStatus = statuses.find(s => s.name === 'TestService');

      expect(testServiceStatus?.available).toBe(false);
      expect(testServiceStatus?.consecutiveFailures).toBe(3);
    });

    it('should use fallback immediately when service is marked unavailable', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fallback');

      // Mark service as unavailable
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      // Reset mock call counts
      operation.mockClear();
      fallback.mockClear();

      // Next call should use fallback immediately
      const result = await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      expect(result).toBe('fallback');
      expect(operation).not.toHaveBeenCalled();
      expect(fallback).toHaveBeenCalledTimes(1);
    });

    it('should reset service status on successful operation', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Temporary failure'))
        .mockResolvedValue('success');
      const fallback = jest.fn().mockReturnValue('fallback');

      // First call fails
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      
      // Second call succeeds
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      const statuses = gracefulDegradationService.getServiceStatuses();
      const testServiceStatus = statuses.find(s => s.name === 'TestService');

      expect(testServiceStatus?.available).toBe(true);
      expect(testServiceStatus?.consecutiveFailures).toBe(0);
    });

    it('should handle async fallback functions', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockResolvedValue('async fallback');

      const result = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { fallback }
      );

      expect(result).toBe('async fallback');
      expect(fallback).toHaveBeenCalledTimes(1);
    });
  });

  describe('caching', () => {
    it('should cache successful results when enabled', async () => {
      const operation = jest.fn().mockResolvedValue('cached result');
      const fallback = jest.fn().mockReturnValue('fallback');

      const result1 = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      const result2 = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      expect(result1).toBe('cached result');
      expect(result2).toBe('cached result');
      expect(operation).toHaveBeenCalledTimes(1); // Only called once due to caching
    });

    it('should use cached result in fallback when available', async () => {
      const operation = jest.fn()
        .mockResolvedValueOnce('original result')
        .mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fresh fallback');

      // First call succeeds and caches result
      await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      // Second call fails but should use cached result
      const result = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      expect(result).toBe('original result');
      expect(fallback).not.toHaveBeenCalled();
    });

    it('should expire cached results after TTL', async () => {
      const operation = jest.fn().mockResolvedValue('result');
      const fallback = jest.fn().mockReturnValue('fallback');

      // Cache with very short TTL
      await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 1 // 1ms TTL
        }
      );

      // Wait for cache to expire
      await new Promise(resolve => setTimeout(resolve, 10));

      // Should call operation again
      await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 1
        }
      );

      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should clear specific cache keys', async () => {
      const operation = jest.fn().mockResolvedValue('result');
      const fallback = jest.fn().mockReturnValue('fallback');

      // Cache result
      await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      // Clear specific cache key
      gracefulDegradationService.clearCache('test-key');

      // Should call operation again
      await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { 
          fallback,
          useCache: true,
          cacheKey: 'test-key',
          cacheTtl: 60000
        }
      );

      expect(operation).toHaveBeenCalledTimes(2);
    });
  });

  describe('service status management', () => {
    it('should track service status correctly', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service error'));
      const fallback = jest.fn().mockReturnValue('fallback');

      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      const statuses = gracefulDegradationService.getServiceStatuses();
      const testServiceStatus = statuses.find(s => s.name === 'TestService');

      expect(testServiceStatus).toBeDefined();
      expect(testServiceStatus?.name).toBe('TestService');
      expect(testServiceStatus?.available).toBe(true); // Still available after 1 failure
      expect(testServiceStatus?.consecutiveFailures).toBe(1);
      expect(testServiceStatus?.lastError).toBe('Service error');
      expect(testServiceStatus?.lastChecked).toBeInstanceOf(Date);
    });

    it('should reset service status manually', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fallback');

      // Mark service as unavailable
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      // Reset status
      gracefulDegradationService.resetServiceStatus('TestService');

      const statuses = gracefulDegradationService.getServiceStatuses();
      const testServiceStatus = statuses.find(s => s.name === 'TestService');

      expect(testServiceStatus?.available).toBe(true);
      expect(testServiceStatus?.consecutiveFailures).toBe(0);
      expect(testServiceStatus?.lastError).toBeUndefined();
    });
  });

  describe('health check', () => {
    it('should perform health check and recover services', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Service failed'));
      const fallback = jest.fn().mockReturnValue('fallback');

      // Mark service as unavailable
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });
      await gracefulDegradationService.executeWithFallback('TestService', operation, { fallback });

      let statuses = gracefulDegradationService.getServiceStatuses();
      let testServiceStatus = statuses.find(s => s.name === 'TestService');
      expect(testServiceStatus?.available).toBe(false);

      // Perform health check
      await gracefulDegradationService.performHealthCheck();

      statuses = gracefulDegradationService.getServiceStatuses();
      testServiceStatus = statuses.find(s => s.name === 'TestService');
      
      // Should reduce consecutive failures and potentially mark as available
      expect(testServiceStatus?.consecutiveFailures).toBeLessThan(3);
    });
  });

  describe('error handling', () => {
    it('should handle different error types', async () => {
      const networkError = new Error('Network timeout');
      const authError = new Error('Authentication failed');
      
      const operation1 = jest.fn().mockRejectedValue(networkError);
      const operation2 = jest.fn().mockRejectedValue(authError);
      const fallback = jest.fn().mockReturnValue('fallback');

      await gracefulDegradationService.executeWithFallback('Service1', operation1, { fallback });
      await gracefulDegradationService.executeWithFallback('Service2', operation2, { fallback });

      const statuses = gracefulDegradationService.getServiceStatuses();
      const service1Status = statuses.find(s => s.name === 'Service1');
      const service2Status = statuses.find(s => s.name === 'Service2');

      expect(service1Status?.lastError).toBe('Network timeout');
      expect(service2Status?.lastError).toBe('Authentication failed');
    });

    it('should handle non-Error objects', async () => {
      const operation = jest.fn().mockRejectedValue('String error');
      const fallback = jest.fn().mockReturnValue('fallback');

      const result = await gracefulDegradationService.executeWithFallback(
        'TestService',
        operation,
        { fallback }
      );

      expect(result).toBe('fallback');
      
      const statuses = gracefulDegradationService.getServiceStatuses();
      const testServiceStatus = statuses.find(s => s.name === 'TestService');
      expect(testServiceStatus?.lastError).toBe('String error');
    });
  });
});