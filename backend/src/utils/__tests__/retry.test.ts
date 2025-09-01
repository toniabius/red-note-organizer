import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { beforeEach } from 'node:test';
import { describe } from 'node:test';
import { withRetry, RetryOptions, makeRetryable } from '../retry';

describe('Retry Utility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('withRetry', () => {
    it('should succeed on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');
      
      const result = await withRetry(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and eventually succeed', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValue('success');
      
      const result = await withRetry(operation, { maxAttempts: 3 });
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should fail after max attempts', async () => {
      const error = new Error('Persistent failure');
      const operation = jest.fn().mockRejectedValue(error);
      
      await expect(withRetry(operation, { maxAttempts: 3 }))
        .rejects.toThrow('Persistent failure');
      
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff delay', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValue('success');
      
      const startTime = Date.now();
      
      await withRetry(operation, { 
        maxAttempts: 3, 
        initialDelay: 100,
        backoffMultiplier: 2
      });
      
      const endTime = Date.now();
      const totalTime = endTime - startTime;
      
      // Should have waited at least 100ms + 200ms = 300ms
      expect(totalTime).toBeGreaterThanOrEqual(250); // Allow some tolerance
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should use custom retry condition', async () => {
      const networkError = new Error('Network error');
      const validationError = new Error('Validation error');
      
      const operation = jest.fn()
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(validationError);
      
      const shouldRetry = (error: Error) => error.message.includes('Network');
      
      await expect(withRetry(operation, { 
        maxAttempts: 3,
        shouldRetry
      })).rejects.toThrow('Validation error');
      
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should not retry when shouldRetry returns false', async () => {
      const error = new Error('Non-retryable error');
      const operation = jest.fn().mockRejectedValue(error);
      
      const shouldRetry = () => false;
      
      await expect(withRetry(operation, { 
        maxAttempts: 3,
        shouldRetry
      })).rejects.toThrow('Non-retryable error');
      
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should call onRetry callback', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockResolvedValue('success');
      
      const onRetry = jest.fn();
      
      await withRetry(operation, { 
        maxAttempts: 2,
        onRetry
      });
      
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onRetry).toHaveBeenCalledWith(
        1,
        expect.any(Error)
      );
    });

    it('should work with different return types', async () => {
      const objectOperation = jest.fn().mockResolvedValue({ data: 'test' });
      const numberOperation = jest.fn().mockResolvedValue(42);
      const arrayOperation = jest.fn().mockResolvedValue([1, 2, 3]);
      
      const objectResult = await withRetry(objectOperation);
      const numberResult = await withRetry(numberOperation);
      const arrayResult = await withRetry(arrayOperation);
      
      expect(objectResult).toEqual({ data: 'test' });
      expect(numberResult).toBe(42);
      expect(arrayResult).toEqual([1, 2, 3]);
    });

    it('should use default options when none provided', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValue('success');
      
      const result = await withRetry(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });
  });

  describe('makeRetryable', () => {
    it('should create a retryable version of a function', async () => {
      const originalFn = jest.fn()
        .mockRejectedValueOnce(new Error('Failure'))
        .mockResolvedValue('success');
      
      const retryableFn = makeRetryable(originalFn, { maxAttempts: 2 });
      
      const result = await retryableFn('arg1', 'arg2');
      
      expect(result).toBe('success');
      expect(originalFn).toHaveBeenCalledTimes(2);
      expect(originalFn).toHaveBeenCalledWith('arg1', 'arg2');
    });

    it('should preserve function arguments', async () => {
      const originalFn = jest.fn().mockResolvedValue('success');
      const retryableFn = makeRetryable(originalFn);
      
      await retryableFn('test', 123, { key: 'value' });
      
      expect(originalFn).toHaveBeenCalledWith('test', 123, { key: 'value' });
    });
  });
});