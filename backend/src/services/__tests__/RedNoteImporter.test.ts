import axios from 'axios';
import { RedNoteImporter } from '../RedNoteImporter';
import { ImportRequest } from '../../../../shared/src/types/ImportTypes';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Add isAxiosError to the mocked axios
(mockedAxios as any).isAxiosError = jest.fn();

describe('RedNoteImporter', () => {
  let importer: RedNoteImporter;
  let mockAxiosInstance: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock axios instance
    mockAxiosInstance = {
      request: jest.fn(),
      get: jest.fn(),
      defaults: { headers: {} },
      interceptors: {
        response: {
          use: jest.fn()
        }
      }
    };

    mockedAxios.create.mockReturnValue(mockAxiosInstance);
    (mockedAxios as any).isAxiosError.mockImplementation((error: any) => {
      return error && error.isAxiosError === true;
    });

    importer = new RedNoteImporter({
      baseUrl: 'https://test-api.xiaohongshu.com',
      timeout: 5000,
      maxRetries: 2,
      baseDelay: 100
    });
  });

  describe('constructor', () => {
    it('should create axios instance with correct config', () => {
      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'https://test-api.xiaohongshu.com',
        timeout: 5000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'RedNoteOrganizer/1.0.0'
        }
      });
    });

    it('should include auth token in headers when provided', () => {
      new RedNoteImporter({ authToken: 'test-token' });
      
      expect(mockedAxios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token'
          })
        })
      );
    });
  });

  describe('setAuthToken', () => {
    it('should update authorization header', () => {
      importer.setAuthToken('new-token');
      
      expect(mockAxiosInstance.defaults.headers['Authorization']).toBe('Bearer new-token');
    });
  });

  describe('importPosts', () => {
    const mockRequest: ImportRequest = {
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-31'),
      userId: 'test-user'
    };

    it('should successfully import posts', async () => {
      const mockApiResponse = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [
              {
                id: 'post1',
                title: 'Test Post 1',
                content: 'Test content 1',
                author: { username: 'author1' },
                publish_time: '2024-01-15T10:00:00Z',
                save_time: '2024-01-15T11:00:00Z',
                url: 'https://xiaohongshu.com/post1',
                images: ['image1.jpg'],
                tags: ['tag1']
              },
              {
                id: 'post2',
                title: 'Test Post 2',
                content: 'Test content 2',
                author: { username: 'author2' },
                publish_time: '2024-01-20T10:00:00Z',
                save_time: '2024-01-20T11:00:00Z',
                url: 'https://xiaohongshu.com/post2',
                images: [],
                tags: []
              }
            ],
            total: 2,
            has_more: false
          }
        }
      };

      mockAxiosInstance.request.mockResolvedValue(mockApiResponse);

      const result = await importer.importPosts(mockRequest);

      expect(result.totalPosts).toBe(2);
      expect(result.successfulImports).toBe(2);
      expect(result.failedImports).toBe(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle API errors gracefully', async () => {
      const error = {
        isAxiosError: true,
        response: {
          status: 500,
          data: { message: 'Internal server error' }
        }
      };

      mockAxiosInstance.request.mockRejectedValue(error);

      const result = await importer.importPosts(mockRequest);

      expect(result.totalPosts).toBe(0);
      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('SERVICE_UNAVAILABLE');
    });

    it('should handle authentication errors', async () => {
      const error = {
        isAxiosError: true,
        response: {
          status: 401,
          data: { message: 'Unauthorized' }
        }
      };

      mockAxiosInstance.request.mockRejectedValue(error);

      const result = await importer.importPosts(mockRequest);

      expect(result.errors[0].message).toContain('Red Note service unavailable');
    });

    it('should handle rate limiting with retry', async () => {
      // Mock the delay function to avoid actual waiting
      jest.spyOn(importer as any, 'delay').mockResolvedValue(undefined);

      const rateLimitError = {
        isAxiosError: true,
        response: {
          status: 429,
          data: { message: 'Rate limited' }
        }
      };

      const successResponse = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [],
            total: 0,
            has_more: false
          }
        }
      };

      mockAxiosInstance.request
        .mockRejectedValueOnce(rateLimitError)
        .mockResolvedValueOnce(successResponse);

      const result = await importer.importPosts(mockRequest);

      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(2);
      expect(result.successfulImports).toBe(0);
      expect(result.errors).toHaveLength(0);
    }, 10000);

    it('should handle malformed post data', async () => {
      const mockApiResponse = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [
              {
                id: 'post1',
                title: 'Valid Post',
                content: 'Valid content',
                author: { username: 'author1' },
                publish_time: '2024-01-15T10:00:00Z',
                save_time: '2024-01-15T11:00:00Z',
                url: 'https://xiaohongshu.com/post1'
              },
              {
                id: 'post2',
                // Missing required fields and invalid dates
                publish_time: 'invalid-date',
                save_time: 'invalid-date',
                url: 'https://xiaohongshu.com/post2'
              }
            ],
            total: 2,
            has_more: false
          }
        }
      };

      mockAxiosInstance.request.mockResolvedValue(mockApiResponse);

      const result = await importer.importPosts(mockRequest);

      expect(result.totalPosts).toBe(2);
      expect(result.successfulImports).toBe(1);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('TRANSFORM_ERROR');
      expect(result.errors[0].postId).toBe('post2');
    });

    it('should handle pagination correctly', async () => {
      const page1Response = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [
              {
                id: 'post1',
                title: 'Post 1',
                content: 'Content 1',
                author: { username: 'author1' },
                publish_time: '2024-01-15T10:00:00Z',
                save_time: '2024-01-15T11:00:00Z',
                url: 'https://xiaohongshu.com/post1'
              }
            ],
            total: 2,
            has_more: true
          }
        }
      };

      const page2Response = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [
              {
                id: 'post2',
                title: 'Post 2',
                content: 'Content 2',
                author: { username: 'author2' },
                publish_time: '2024-01-20T10:00:00Z',
                save_time: '2024-01-20T11:00:00Z',
                url: 'https://xiaohongshu.com/post2'
              }
            ],
            total: 2,
            has_more: false
          }
        }
      };

      mockAxiosInstance.request
        .mockResolvedValueOnce(page1Response)
        .mockResolvedValueOnce(page2Response);

      const result = await importer.importPosts(mockRequest);

      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(2);
      expect(result.totalPosts).toBe(2);
      expect(result.successfulImports).toBe(2);
    });
  });

  describe('testConnection', () => {
    it('should return true for successful connection', async () => {
      mockAxiosInstance.get.mockResolvedValue({ status: 200 });

      const result = await importer.testConnection();

      expect(result).toBe(true);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/v1/health');
    });

    it('should return false for failed connection', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));

      const result = await importer.testConnection();

      expect(result).toBe(false);
    });
  });

  describe('getRateLimitStatus', () => {
    it('should return rate limit info when available', async () => {
      const mockResponse = {
        headers: {
          'x-ratelimit-remaining': '100',
          'x-ratelimit-reset': new Date(1640995200000).toISOString()
        }
      };

      mockAxiosInstance.get.mockResolvedValue(mockResponse);

      const result = await importer.getRateLimitStatus();

      expect(result).toEqual({
        remaining: 100,
        resetTime: new Date(new Date(1640995200000).toISOString())
      });
    });

    it('should return null on error', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));

      const result = await importer.getRateLimitStatus();

      expect(result).toBe(null);
    });
  });

  describe('retry mechanism', () => {
    const mockRequest: ImportRequest = {
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-31'),
      userId: 'test-user'
    };

    it('should retry on network errors', async () => {
      const networkError = {
        isAxiosError: true,
        code: 'ECONNRESET'
      };

      const successResponse = {
        data: {
          status: 200,
          message: 'Success',
          data: {
            posts: [],
            total: 0,
            has_more: false
          }
        }
      };

      mockAxiosInstance.request
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce(successResponse);

      const result = await importer.importPosts(mockRequest);

      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should not retry on 4xx client errors', async () => {
      const clientError = {
        isAxiosError: true,
        response: {
          status: 400,
          data: { message: 'Bad request' }
        }
      };

      mockAxiosInstance.request.mockRejectedValue(clientError);

      const result = await importer.importPosts(mockRequest);

      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should stop retrying after max attempts', async () => {
      // Mock the delay function to avoid actual waiting
      jest.spyOn(importer as any, 'delay').mockResolvedValue(undefined);

      const serverError = {
        isAxiosError: true,
        response: {
          status: 500,
          data: { message: 'Server error' }
        }
      };

      mockAxiosInstance.request.mockRejectedValue(serverError);

      try {
        await importer.importPosts(mockRequest);
      } catch (error) {
        // Expected to fail after retries
      }

      // Should try initial + 2 retries = 3 total attempts
      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(3);
    });
  });
});