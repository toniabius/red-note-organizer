/**
 * Service for handling graceful degradation when external services are unavailable
 */

import { logger } from '../utils/logger';
import { ExternalServiceError } from '../utils/errors';

export interface ServiceStatus {
  name: string;
  available: boolean;
  lastChecked: Date;
  lastError?: string;
  consecutiveFailures: number;
}

export interface FallbackOptions<T> {
  /** Fallback function to use when service is unavailable */
  fallback: () => Promise<T> | T;
  /** Whether to use cache if available */
  useCache?: boolean;
  /** Cache key for storing/retrieving cached results */
  cacheKey?: string;
  /** Cache TTL in milliseconds */
  cacheTtl?: number;
}

class GracefulDegradationService {
  private serviceStatuses = new Map<string, ServiceStatus>();
  private cache = new Map<string, { data: any; expires: Date }>();
  private readonly maxConsecutiveFailures = 3;
  private readonly checkInterval = 60000; // 1 minute

  /**
   * Execute operation with graceful degradation
   */
  async executeWithFallback<T>(
    serviceName: string,
    operation: () => Promise<T>,
    options: FallbackOptions<T>
  ): Promise<T> {
    const status = this.getServiceStatus(serviceName);
    
    // If service is marked as unavailable, use fallback immediately
    if (!status.available && status.consecutiveFailures >= this.maxConsecutiveFailures) {
      logger.warn(`Service ${serviceName} is marked unavailable, using fallback`);
      return this.useFallback(options);
    }
    
    try {
      // Try the main operation
      const result = await operation();
      
      // Mark service as available on success
      this.markServiceAvailable(serviceName);
      
      // Cache the result if caching is enabled
      if (options.useCache && options.cacheKey) {
        this.cacheResult(options.cacheKey, result, options.cacheTtl);
      }
      
      return result;
    } catch (error) {
      // Mark service failure
      this.markServiceFailure(serviceName, (error as Error).message);
      
      logger.warn(`Service ${serviceName} failed, attempting fallback`, {
        error: (error as Error).message,
        consecutiveFailures: status.consecutiveFailures + 1
      });
      
      // Use fallback
      return this.useFallback(options);
    }
  }

  /**
   * Use fallback with optional caching
   */
  private async useFallback<T>(options: FallbackOptions<T>): Promise<T> {
    // Try cache first if enabled
    if (options.useCache && options.cacheKey) {
      const cached = this.getCachedResult<T>(options.cacheKey);
      if (cached) {
        logger.info(`Using cached result for ${options.cacheKey}`);
        return cached;
      }
    }
    
    // Use fallback function
    const result = await Promise.resolve(options.fallback());
    
    // Cache fallback result if caching is enabled
    if (options.useCache && options.cacheKey) {
      this.cacheResult(options.cacheKey, result, options.cacheTtl);
    }
    
    return result;
  }

  /**
   * Get service status
   */
  private getServiceStatus(serviceName: string): ServiceStatus {
    if (!this.serviceStatuses.has(serviceName)) {
      this.serviceStatuses.set(serviceName, {
        name: serviceName,
        available: true,
        lastChecked: new Date(),
        consecutiveFailures: 0
      });
    }
    return this.serviceStatuses.get(serviceName)!;
  }

  /**
   * Mark service as available
   */
  private markServiceAvailable(serviceName: string): void {
    const status = this.getServiceStatus(serviceName);
    status.available = true;
    status.lastChecked = new Date();
    status.consecutiveFailures = 0;
    status.lastError = undefined;
  }

  /**
   * Mark service failure
   */
  private markServiceFailure(serviceName: string, error: string): void {
    const status = this.getServiceStatus(serviceName);
    status.lastChecked = new Date();
    status.consecutiveFailures += 1;
    status.lastError = error;
    
    if (status.consecutiveFailures >= this.maxConsecutiveFailures) {
      status.available = false;
      logger.error(`Service ${serviceName} marked as unavailable after ${status.consecutiveFailures} consecutive failures`);
    }
  }

  /**
   * Cache result
   */
  private cacheResult<T>(key: string, data: T, ttl: number = 300000): void {
    const expires = new Date(Date.now() + ttl);
    this.cache.set(key, { data, expires });
  }

  /**
   * Get cached result
   */
  private getCachedResult<T>(key: string): T | null {
    const cached = this.cache.get(key);
    if (!cached) return null;
    
    if (cached.expires < new Date()) {
      this.cache.delete(key);
      return null;
    }
    
    return cached.data as T;
  }

  /**
   * Get all service statuses
   */
  getServiceStatuses(): ServiceStatus[] {
    return Array.from(this.serviceStatuses.values());
  }

  /**
   * Reset service status (for manual recovery)
   */
  resetServiceStatus(serviceName: string): void {
    const status = this.getServiceStatus(serviceName);
    status.available = true;
    status.consecutiveFailures = 0;
    status.lastError = undefined;
    logger.info(`Service ${serviceName} status reset manually`);
  }

  /**
   * Clear cache
   */
  clearCache(key?: string): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }

  /**
   * Health check for all services
   */
  async performHealthCheck(): Promise<ServiceStatus[]> {
    const statuses = this.getServiceStatuses();
    
    for (const status of statuses) {
      // Only check services that have been failing
      if (!status.available) {
        const timeSinceLastCheck = Date.now() - status.lastChecked.getTime();
        
        // Check every minute for failed services
        if (timeSinceLastCheck > this.checkInterval) {
          logger.info(`Performing health check for ${status.name}`);
          // Reset consecutive failures to allow retry
          status.consecutiveFailures = Math.max(0, status.consecutiveFailures - 1);
          if (status.consecutiveFailures < this.maxConsecutiveFailures) {
            status.available = true;
          }
        }
      }
    }
    
    return statuses;
  }
}

// Export singleton instance
export const gracefulDegradationService = new GracefulDegradationService();