import axios from 'axios';
import { RedNotePost } from '../../../shared/src/types/RedNotePost';
import { ImportRequest, ImportResult, ImportError } from '../../../shared/src/types/ImportTypes';
import { ExternalServiceError, RateLimitError, ImportError as CustomImportError } from '../utils/errors';
import { withRetry, RETRY_CONFIGS } from '../utils/retry';
import { logger } from '../utils/logger';
import { gracefulDegradationService } from './GracefulDegradationService';

/**
 * Configuration for Red Note API integration
 */
interface RedNoteConfig {
  /** Base URL for Red Note API */
  baseUrl: string;
  /** Authentication token */
  authToken?: string;
  /** Request timeout in milliseconds */
  timeout: number;
  /** Maximum number of retry attempts */
  maxRetries: number;
  /** Base delay for exponential backoff in milliseconds */
  baseDelay: number;
}

/**
 * Raw response from Red Note API
 */
interface RedNoteApiResponse {
  data: {
    posts: Array<{
      id: string;
      title: string;
      content: string;
      author: {
        username: string;
      };
      publish_time: string;
      save_time: string;
      url: string;
      images?: string[];
      tags?: string[];
    }>;
    total: number;
    has_more: boolean;
  };
  status: number;
  message: string;
}

/**
 * Service for importing posts from Red Note platform
 */
export class RedNoteImporter {
  private client: any;
  private config: RedNoteConfig;

  constructor(config: Partial<RedNoteConfig> = {}) {
    this.config = {
      baseUrl: config.baseUrl || 'https://api.xiaohongshu.com',
      authToken: config.authToken,
      timeout: config.timeout || 30000,
      maxRetries: config.maxRetries || 3,
      baseDelay: config.baseDelay || 1000,
      ...config
    };

    this.client = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'RedNoteOrganizer/1.0.0',
        ...(this.config.authToken && { 'Authorization': `Bearer ${this.config.authToken}` })
      }
    });

    // Add response interceptor for enhanced error handling
    this.client.interceptors.response.use(
      (response: any) => response,
      (error: any) => {
        const status = error.response?.status;
        const message = error.response?.data?.message || error.message;
        
        if (status === 429) {
          const retryAfter = parseInt(error.response?.headers['retry-after']) || 60;
          throw new RateLimitError(`Red Note API rate limit exceeded: ${message}`, retryAfter);
        } else if (status >= 500) {
          throw new ExternalServiceError('RedNote', `Server error: ${message}`, true);
        } else if (status === 401 || status === 403) {
          throw new ExternalServiceError('RedNote', `Authentication error: ${message}`, false);
        } else {
          throw new ExternalServiceError('RedNote', message, false);
        }
      }
    );
  }

  /**
   * Set authentication token for API requests
   */
  setAuthToken(token: string): void {
    this.config.authToken = token;
    this.client.defaults.headers['Authorization'] = `Bearer ${token}`;
  }

  /**
   * Import saved posts from Red Note within specified date range with enhanced error handling
   */
  async importPosts(request: ImportRequest): Promise<ImportResult> {
    const result: ImportResult = {
      totalPosts: 0,
      successfulImports: 0,
      failedImports: 0,
      errors: []
    };

    return gracefulDegradationService.executeWithFallback(
      'RedNote',
      async () => {
        logger.info(`Starting import for user ${request.userId}`, {
          startDate: request.startDate.toISOString(),
          endDate: request.endDate.toISOString()
        });
        
        const posts = await this.fetchSavedPostsWithRetry(request.startDate, request.endDate, request.userId);
        result.totalPosts = posts.length;

        logger.info(`Found ${posts.length} posts to import`);

        for (const rawPost of posts) {
          try {
            const post = this.transformPost(rawPost);
            // Here we would typically save to database, but for now we just count success
            result.successfulImports++;
            logger.debug(`Successfully processed post: ${post.id}`);
          } catch (error) {
            result.failedImports++;
            const importError: ImportError = {
              postId: rawPost.id,
              message: error instanceof Error ? error.message : 'Unknown error',
              code: 'TRANSFORM_ERROR'
            };
            result.errors.push(importError);
            logger.error(`Failed to process post ${rawPost.id}`, error as Error);
          }
        }

        // Check if too many failures occurred
        if (result.failedImports > result.totalPosts * 0.5) {
          throw new CustomImportError(
            `Import failed: ${result.failedImports} out of ${result.totalPosts} posts failed`,
            result.failedImports,
            result.totalPosts
          );
        }

        logger.info(`Import completed successfully`, {
          successful: result.successfulImports,
          failed: result.failedImports,
          total: result.totalPosts
        });
        
        return result;
      },
      {
        fallback: () => {
          logger.warn('Using fallback for Red Note import - returning empty result');
          return {
            totalPosts: 0,
            successfulImports: 0,
            failedImports: 0,
            errors: [{
              message: 'Red Note service unavailable, please try again later',
              code: 'SERVICE_UNAVAILABLE'
            }]
          };
        },
        useCache: false // Don't cache import results
      }
    );
  }

  /**
   * Fetch saved posts with retry mechanism
   */
  private async fetchSavedPostsWithRetry(startDate: Date, endDate: Date, userId: string): Promise<any[]> {
    return withRetry(
      () => this.fetchSavedPosts(startDate, endDate, userId),
      {
        ...RETRY_CONFIGS.NETWORK,
        onRetry: (attempt, error) => {
          logger.warn(`Retrying Red Note API call (attempt ${attempt})`, {
            error: error.message,
            userId,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString()
          });
        }
      }
    );
  }

  /**
   * Generate mock data for development
   */
  private generateMockPosts(startDate: Date, endDate: Date): any[] {
    const mockPosts = [
      {
        id: 'mock-post-1',
        title: '健康早餐食谱分享',
        content: '今天分享一个超简单的健康早餐做法！需要准备燕麦、香蕉、蓝莓和酸奶。先把燕麦用热水冲泡，然后加入切片香蕉和新鲜蓝莓，最后淋上酸奶就完成了。这个早餐富含纤维和蛋白质，营养均衡又美味！',
        author: { username: 'healthy_foodie' },
        publish_time: '2024-01-15T08:30:00Z',
        save_time: '2024-01-15T09:00:00Z',
        url: 'https://rednote.com/mock-post-1',
        images: ['https://example.com/breakfast1.jpg'],
        tags: ['健康', '早餐', '食谱', '营养']
      },
      {
        id: 'mock-post-2',
        title: '10分钟瑜伽晨练',
        content: '分享一套适合初学者的10分钟晨练瑜伽动作。包括猫牛式、下犬式、战士一式等基础动作。每天坚持练习可以改善身体柔韧性，缓解肌肉紧张。记得练习前要热身，练习后要放松哦！',
        author: { username: 'yoga_master' },
        publish_time: '2024-01-16T07:00:00Z',
        save_time: '2024-01-16T07:30:00Z',
        url: 'https://rednote.com/mock-post-2',
        images: ['https://example.com/yoga1.jpg', 'https://example.com/yoga2.jpg'],
        tags: ['瑜伽', '运动', '健身', '晨练']
      },
      {
        id: 'mock-post-3',
        title: 'React Hooks 使用技巧',
        content: '总结了一些React Hooks的实用技巧：1. 使用useCallback优化性能 2. 用useMemo缓存计算结果 3. 自定义Hook提高代码复用性。这些技巧可以让你的React应用更高效！',
        author: { username: 'dev_tips' },
        publish_time: '2024-01-17T14:20:00Z',
        save_time: '2024-01-17T14:45:00Z',
        url: 'https://rednote.com/mock-post-3',
        tags: ['编程', 'React', 'JavaScript', '前端开发']
      },
      {
        id: 'mock-post-4',
        title: '可爱猫咪日常',
        content: '我家橘猫今天又做了很多可爱的事情！早上趴在阳台晒太阳，中午跟着我在家办公，晚上还会主动过来要抱抱。真的太治愈了！养猫的快乐就是这么简单纯粹。',
        author: { username: 'cat_lover' },
        publish_time: '2024-01-18T16:30:00Z',
        save_time: '2024-01-18T17:00:00Z',
        url: 'https://rednote.com/mock-post-4',
        images: ['https://example.com/cat1.jpg', 'https://example.com/cat2.jpg', 'https://example.com/cat3.jpg'],
        tags: ['猫咪', '宠物', '日常', '治愈']
      },
      {
        id: 'mock-post-5',
        title: '周末待办清单',
        content: '这个周末的计划：1. 整理房间和衣柜 2. 去超市买下周的食材 3. 完成工作项目的文档 4. 和朋友约饭看电影 5. 读完那本一直在看的书。希望能全部完成！',
        author: { username: 'organized_life' },
        publish_time: '2024-01-19T10:00:00Z',
        save_time: '2024-01-19T10:15:00Z',
        url: 'https://rednote.com/mock-post-5',
        tags: ['待办', '计划', '生活', '周末']
      }
    ];

    // Filter posts by date range
    return mockPosts.filter(post => {
      const saveDate = new Date(post.save_time);
      return saveDate >= startDate && saveDate <= endDate;
    });
  }

  /**
   * Fetch saved posts from Red Note API with date filtering
   */
  private async fetchSavedPosts(startDate: Date, endDate: Date, userId: string): Promise<any[]> {
    // Use mock data in development mode
    if (process.env.USE_MOCK_DATA === 'true' || process.env.NODE_ENV === 'development') {
      logger.info('Using mock data for development');
      await this.delay(1000); // Simulate API delay
      return this.generateMockPosts(startDate, endDate);
    }
    const allPosts: any[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      try {
        console.log(`Fetching page ${page} of saved posts...`);
        
        const response = await this.makeRequestWithRetry<RedNoteApiResponse>('/api/v1/user/saved-posts', {
          params: {
            user_id: userId,
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            page: page,
            limit: 50 // Reasonable batch size
          }
        });

        if (response.data.status !== 200) {
          throw new Error(`API returned status ${response.data.status}: ${response.data.message}`);
        }

        const posts = response.data.data.posts || [];
        allPosts.push(...posts);
        
        hasMore = response.data.data.has_more && posts.length > 0;
        page++;

        // Add small delay between requests to be respectful
        if (hasMore) {
          await this.delay(500);
        }

      } catch (error: any) {
        if ((axios as any).isAxiosError && (axios as any).isAxiosError(error)) {
          if (error.response?.status === 429) {
            // Rate limited - wait longer and retry
            console.log('Rate limited, waiting before retry...');
            await this.delay(5000);
            continue;
          } else if (error.response?.status === 401) {
            throw new Error('Authentication failed. Please check your credentials.');
          } else if (error.response?.status === 403) {
            throw new Error('Access forbidden. You may not have permission to access saved posts.');
          }
        }
        throw error;
      }
    }

    console.log(`Fetched ${allPosts.length} posts total`);
    return allPosts;
  }

  /**
   * Transform raw API response to RedNotePost interface
   */
  private transformPost(rawPost: any): RedNotePost {
    try {
      // Validate required fields
      if (!rawPost.id) {
        throw new Error('Missing required field: id');
      }
      if (!rawPost.url) {
        throw new Error('Missing required field: url');
      }
      
      const publishDate = new Date(rawPost.publish_time);
      const saveDate = new Date(rawPost.save_time);
      
      if (isNaN(publishDate.getTime())) {
        throw new Error('Invalid publish_time format');
      }
      if (isNaN(saveDate.getTime())) {
        throw new Error('Invalid save_time format');
      }

      return {
        id: rawPost.id,
        title: rawPost.title || '',
        content: rawPost.content || '',
        author: rawPost.author?.username || 'Unknown',
        publishDate,
        saveDate,
        sourceUrl: rawPost.url,
        images: rawPost.images || [],
        tags: rawPost.tags || []
      };
    } catch (error) {
      throw new Error(`Failed to transform post data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Make HTTP request with exponential backoff retry mechanism
   */
  private async makeRequestWithRetry<T>(url: string, config: any = {}, attempt: number = 1): Promise<any> {
    try {
      return await this.client.request({ url, ...config });
    } catch (error: any) {
      if (attempt > this.config.maxRetries) {
        throw error;
      }

      // Only retry on network errors or 5xx server errors
      if ((axios as any).isAxiosError && (axios as any).isAxiosError(error)) {
        const shouldRetry = !error.response || 
                           error.response.status >= 500 || 
                           error.code === 'ECONNRESET' ||
                           error.code === 'ETIMEDOUT';
        
        if (!shouldRetry) {
          throw error;
        }
      }

      const delay = this.config.baseDelay * Math.pow(2, attempt - 1);
      console.log(`Request failed (attempt ${attempt}/${this.config.maxRetries}), retrying in ${delay}ms...`);
      
      await this.delay(delay);
      return this.makeRequestWithRetry<T>(url, config, attempt + 1);
    }
  }

  /**
   * Utility method for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Test connection to Red Note API
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.get('/api/v1/health');
      return response.status === 200;
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }

  /**
   * Get current rate limit status
   */
  async getRateLimitStatus(): Promise<{ remaining: number; resetTime: Date } | null> {
    try {
      const response = await this.client.get('/api/v1/rate-limit');
      const resetTimeValue = response.headers['x-ratelimit-reset'];
      const resetTime = resetTimeValue ? new Date(resetTimeValue) : new Date(Date.now());
      
      return {
        remaining: parseInt(response.headers['x-ratelimit-remaining'] || '0'),
        resetTime
      };
    } catch (error) {
      console.error('Failed to get rate limit status:', error);
      return null;
    }
  }
}