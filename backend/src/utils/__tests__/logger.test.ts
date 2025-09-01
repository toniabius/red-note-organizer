import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { describe } from 'node:test';
import { afterEach } from 'node:test';
import { beforeEach } from 'node:test';
import { describe } from 'node:test';
import { logger } from '../logger';

describe('Logger', () => {
  let consoleSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('log levels', () => {
    it('should log info messages', () => {
      logger.info('Test info message');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('INFO: Test info message')
      );
    });

    it('should log warn messages', () => {
      logger.warn('Test warning message');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('WARN: Test warning message')
      );
    });

    it('should log error messages', () => {
      logger.error('Test error message');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('ERROR: Test error message')
      );
    });

    it('should log debug messages when debug level is set', () => {
      logger.setLogLevel(3); // DEBUG level
      logger.debug('Test debug message');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('DEBUG: Test debug message')
      );
    });
  });

  describe('context logging', () => {
    it('should include context object in log message', () => {
      const context = { userId: '123', action: 'create' };
      logger.info('User action', context);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('INFO: User action | Context: {"userId":"123","action":"create"}')
      );
    });

    it('should handle empty context', () => {
      logger.info('Message without context', {});
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('INFO: Message without context | Context: {}')
      );
    });

    it('should handle undefined context', () => {
      logger.info('Message without context');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('INFO: Message without context')
      );
      expect(consoleSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Context:')
      );
    });

    it('should handle complex context objects', () => {
      const context = {
        user: { id: '123', name: 'John' },
        metadata: { timestamp: new Date('2024-01-01'), count: 5 },
        tags: ['important', 'user-action']
      };
      
      logger.info('Complex context', context);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('INFO: Complex context | Context:')
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('"user":{"id":"123","name":"John"}')
      );
    });
  });

  describe('error logging with Error objects', () => {
    it('should log Error objects with stack trace', () => {
      const error = new Error('Test error');
      logger.error('An error occurred', error);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('ERROR: An error occurred')
      );
      // Should include error details in console.error
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error details:', error
      );
    });

    it('should handle custom error properties', () => {
      const error = new Error('Custom error') as any;
      error.code = 'CUSTOM_ERROR';
      error.statusCode = 400;
      
      logger.error('Custom error occurred', error);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('ERROR: Custom error occurred')
      );
    });
  });

  describe('timestamp formatting', () => {
    it('should include ISO timestamp in log messages', () => {
      logger.info('Test message');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringMatching(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]/)
      );
    });
  });

  describe('singleton logger instance', () => {
    it('should export a singleton logger instance', () => {
      expect(logger).toBeDefined();
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });

    it('should maintain state across calls', () => {
      logger.info('First message');
      logger.warn('Second message');
      
      expect(consoleSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('log filtering by level', () => {
    it('should filter debug messages based on log level', () => {
      // Reset console spy
      consoleSpy.mockClear();
      
      // Set log level to INFO (should not log debug messages)
      logger.setLogLevel(2); // INFO level
      logger.debug('Debug message');
      
      // Debug message should not be logged at INFO level
      expect(consoleSpy).not.toHaveBeenCalled();
      
      // Set log level to DEBUG (should log debug messages)
      logger.setLogLevel(3); // DEBUG level
      logger.debug('Debug message');
      
      // Debug message should be logged at DEBUG level
      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('performance logging', () => {
    it('should support performance timing', () => {
      const startTime = Date.now();
      
      // Simulate some work
      setTimeout(() => {
        const duration = Date.now() - startTime;
        logger.info('Operation completed', { duration });
        
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('duration')
        );
      }, 10);
    });
  });
});