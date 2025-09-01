import { ImportProcessor, ImportProgress } from '../ImportProcessor';
import { RedNoteImporter } from '../RedNoteImporter';
import { CategorizationEngine } from '../CategorizationEngine';
import { DateExtractionService } from '../DateExtractionService';
import { PostRepository, PostWithMetadata } from '../../repositories/PostRepository';
import { CategoryRepository, CategoryWithMetadata } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';
import { ExtractedDateRepository } from '../../repositories/ExtractedDateRepository';
import { ImportRequest } from '../../../../shared/src/types/ImportTypes';
import { RedNotePost } from '../../../../shared/src/types/RedNotePost';
import { PostCategory } from '../../../../shared/src/types/PostCategory';
import { DateExtractionResult } from '../../../../shared/src/types/DateExtraction';

// Mock all dependencies
jest.mock('../RedNoteImporter');
jest.mock('../CategorizationEngine');
jest.mock('../DateExtractionService');
jest.mock('../../repositories/PostRepository');
jest.mock('../../repositories/CategoryRepository');
jest.mock('../../repositories/TodoRepository');
jest.mock('../../repositories/ExtractedDateRepository');

describe('ImportProcessor', () => {
  let importProcessor: ImportProcessor;
  let mockRedNoteImporter: jest.Mocked<RedNoteImporter>;
  let mockCategorizationEngine: jest.Mocked<CategorizationEngine>;
  let mockDateExtractionService: jest.Mocked<DateExtractionService>;
  let mockPostRepository: jest.Mocked<PostRepository>;
  let mockCategoryRepository: jest.Mocked<CategoryRepository>;
  let mockTodoRepository: jest.Mocked<TodoRepository>;
  let mockExtractedDateRepository: jest.Mocked<ExtractedDateRepository>;

  const mockRequest: ImportRequest = {
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-01-31'),
    userId: 'test-user'
  };

  const mockPost: RedNotePost = {
    id: 'test-post-1',
    title: 'Test Post',
    content: 'This is a test post content with a deadline on January 15th',
    author: 'test-author',
    publishDate: new Date('2024-01-10'),
    saveDate: new Date('2024-01-11'),
    sourceUrl: 'https://xiaohongshu.com/test-post-1',
    images: [],
    tags: ['test']
  };

  const mockCategory: PostCategory = {
    id: 'todo-category',
    name: 'Todo',
    type: 'todo',
    description: 'Todo items'
  };

  const mockCategoryWithMetadata: CategoryWithMetadata = {
    ...mockCategory,
    createdAt: new Date()
  };

  const mockPostWithMetadata: PostWithMetadata = {
    ...mockPost,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    // Create mocked instances
    mockRedNoteImporter = new RedNoteImporter() as jest.Mocked<RedNoteImporter>;
    mockCategorizationEngine = new CategorizationEngine({} as any) as jest.Mocked<CategorizationEngine>;
    mockDateExtractionService = new DateExtractionService() as jest.Mocked<DateExtractionService>;
    mockPostRepository = new PostRepository({} as any) as jest.Mocked<PostRepository>;
    mockCategoryRepository = new CategoryRepository({} as any) as jest.Mocked<CategoryRepository>;
    mockTodoRepository = new TodoRepository({} as any) as jest.Mocked<TodoRepository>;
    mockExtractedDateRepository = new ExtractedDateRepository({} as any) as jest.Mocked<ExtractedDateRepository>;

    // Create ImportProcessor instance
    importProcessor = new ImportProcessor(
      mockRedNoteImporter,
      mockCategorizationEngine,
      mockDateExtractionService,
      mockPostRepository,
      mockCategoryRepository,
      mockTodoRepository,
      mockExtractedDateRepository,
      {
        batchSize: 2,
        maxConcurrency: 1,
        enableProgressTracking: true,
        validateData: true
      }
    );

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('processImport', () => {
    it('should successfully process import with progress tracking', async () => {
      // Setup mocks
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 2,
        successfulImports: 2,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Contains action items'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [{
          date: new Date('2024-01-15'),
          confidence: 0.8,
          context: 'deadline on January 15th',
          type: 'deadline'
        }],
        suggestedDeadline: new Date('2024-01-15')
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(null);
      mockCategoryRepository.create.mockResolvedValue(mockCategoryWithMetadata);
      mockTodoRepository.create.mockResolvedValue({
        postId: 'test-post-1',
        isCompleted: false,
        deadline: new Date('2024-01-15'),
        priority: 0,
        customNotes: ''
      });
      mockExtractedDateRepository.create.mockResolvedValue({
        id: 1,
        postId: 'test-post-1',
        date: new Date('2024-01-15'),
        confidence: 0.8,
        context: 'deadline on January 15th',
        type: 'deadline',
        createdAt: new Date()
      });

      // Track progress updates
      const progressUpdates: ImportProgress[] = [];
      const progressCallback = (progress: ImportProgress) => {
        progressUpdates.push({ ...progress });
      };

      // Execute
      const result = await importProcessor.processImport(mockRequest, progressCallback);

      // Verify result
      expect(result.totalPosts).toBe(2);
      expect(result.successfulImports).toBe(2);
      expect(result.failedImports).toBe(0);
      expect(result.errors).toHaveLength(0);

      // Verify progress tracking
      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(progressUpdates[0].currentStage).toBe('importing');
      expect(progressUpdates[progressUpdates.length - 1].currentStage).toBe('complete');
      expect(progressUpdates[progressUpdates.length - 1].progressPercentage).toBe(100);

      // Verify service calls
      expect(mockRedNoteImporter.importPosts).toHaveBeenCalledWith(mockRequest);
      expect(mockCategorizationEngine.categorizePost).toHaveBeenCalledTimes(2);
      expect(mockDateExtractionService.extractDates).toHaveBeenCalledTimes(2);
      expect(mockPostRepository.create).toHaveBeenCalledTimes(2);
    });

    it('should handle empty import result', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 0,
        successfulImports: 0,
        failedImports: 0,
        errors: []
      });

      const result = await importProcessor.processImport(mockRequest);

      expect(result.totalPosts).toBe(0);
      expect(result.successfulImports).toBe(0);
      expect(mockCategorizationEngine.categorizePost).not.toHaveBeenCalled();
    });

    it('should handle categorization errors gracefully', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockRejectedValue(new Error('Categorization failed'));

      const result = await importProcessor.processImport(mockRequest);

      expect(result.totalPosts).toBe(1);
      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('POST_PROCESSING_FAILED');
    });

    it('should handle date extraction errors gracefully', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Test category'
      });

      mockDateExtractionService.extractDates.mockImplementation(() => {
        throw new Error('Date extraction failed');
      });

      const result = await importProcessor.processImport(mockRequest);

      expect(result.totalPosts).toBe(1);
      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should handle database save errors', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Test category'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [],
        suggestedDeadline: undefined
      });

      mockPostRepository.create.mockRejectedValue(new Error('Database error'));

      const result = await importProcessor.processImport(mockRequest);

      expect(result.totalPosts).toBe(1);
      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('SAVE_FAILED');
    });

    it('should process posts in batches', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 5,
        successfulImports: 5,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Test category'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [],
        suggestedDeadline: undefined
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(null);
      mockCategoryRepository.create.mockResolvedValue(mockCategoryWithMetadata);

      const progressUpdates: ImportProgress[] = [];
      const progressCallback = (progress: ImportProgress) => {
        progressUpdates.push({ ...progress });
      };

      const result = await importProcessor.processImport(mockRequest, progressCallback);

      expect(result.totalPosts).toBe(5);
      expect(result.successfulImports).toBe(5);

      // Verify batch processing (batch size is 2, so should have 3 batches)
      const batchUpdates = progressUpdates.filter(p => p.currentBatch !== undefined);
      expect(batchUpdates.length).toBeGreaterThan(0);
      expect(Math.max(...batchUpdates.map(p => p.currentBatch || 0))).toBe(3);
    });

    it('should create todo items for todo category posts', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory, // This is a todo category
        confidence: 0.9,
        reasoning: 'Contains action items'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [{
          date: new Date('2024-01-15'),
          confidence: 0.8,
          context: 'deadline',
          type: 'deadline'
        }],
        suggestedDeadline: new Date('2024-01-15')
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(null);
      mockCategoryRepository.create.mockResolvedValue(mockCategoryWithMetadata);
      mockTodoRepository.create.mockResolvedValue({
        postId: 'test-post-1',
        isCompleted: false,
        deadline: new Date('2024-01-15'),
        priority: 0,
        customNotes: ''
      });
      mockExtractedDateRepository.create.mockResolvedValue({
        id: 1,
        postId: 'test-post-1',
        date: new Date('2024-01-15'),
        confidence: 0.8,
        context: 'deadline',
        type: 'deadline',
        createdAt: new Date()
      });

      const result = await importProcessor.processImport(mockRequest);

      expect(result.successfulImports).toBe(1);
      expect(mockTodoRepository.create).toHaveBeenCalledWith({
        postId: expect.any(String),
        deadline: new Date('2024-01-15'),
        priority: 0,
        customNotes: ''
      });
    });

    it('should validate post data when validation is enabled', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      // Mock the generateMockPosts to return invalid post
      const originalGenerateMockPosts = (importProcessor as any).generateMockPosts;
      (importProcessor as any).generateMockPosts = jest.fn().mockReturnValue([{
        id: '', // Invalid: empty ID
        title: 'Test',
        content: 'Test content',
        author: 'author',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com',
        images: [],
        tags: []
      }]);

      const result = await importProcessor.processImport(mockRequest);

      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(1);
      expect(result.errors[0].message).toContain('Post ID is required');

      // Restore original method
      (importProcessor as any).generateMockPosts = originalGenerateMockPosts;
    });

    it('should handle import processor errors', async () => {
      mockRedNoteImporter.importPosts.mockRejectedValue(new Error('Import failed'));

      const result = await importProcessor.processImport(mockRequest);

      expect(result.totalPosts).toBe(0);
      expect(result.successfulImports).toBe(0);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('PROCESSING_FAILED');
    });
  });

  describe('getProcessingStats', () => {
    it('should return processing statistics', async () => {
      const stats = await importProcessor.getProcessingStats();

      expect(stats).toHaveProperty('totalPostsProcessed');
      expect(stats).toHaveProperty('averageProcessingTime');
      expect(stats).toHaveProperty('categoryDistribution');
      expect(stats).toHaveProperty('errorRate');
    });
  });

  describe('batch processing', () => {
    it('should respect max concurrency limits', async () => {
      const processor = new ImportProcessor(
        mockRedNoteImporter,
        mockCategorizationEngine,
        mockDateExtractionService,
        mockPostRepository,
        mockCategoryRepository,
        mockTodoRepository,
        mockExtractedDateRepository,
        {
          batchSize: 10,
          maxConcurrency: 2
        }
      );

      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 4,
        successfulImports: 4,
        failedImports: 0,
        errors: []
      });

      let concurrentCalls = 0;
      let maxConcurrentCalls = 0;

      mockCategorizationEngine.categorizePost.mockImplementation(async () => {
        concurrentCalls++;
        maxConcurrentCalls = Math.max(maxConcurrentCalls, concurrentCalls);
        
        // Simulate async work
        await new Promise(resolve => setTimeout(resolve, 10));
        
        concurrentCalls--;
        return {
          category: mockCategory,
          confidence: 0.9,
          reasoning: 'Test'
        };
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [],
        suggestedDeadline: undefined
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(mockCategoryWithMetadata);

      await processor.processImport(mockRequest);

      // Should not exceed max concurrency
      expect(maxConcurrentCalls).toBeLessThanOrEqual(2);
    });
  });

  describe('progress tracking', () => {
    it('should disable progress tracking when configured', async () => {
      const processor = new ImportProcessor(
        mockRedNoteImporter,
        mockCategorizationEngine,
        mockDateExtractionService,
        mockPostRepository,
        mockCategoryRepository,
        mockTodoRepository,
        mockExtractedDateRepository,
        {
          enableProgressTracking: false
        }
      );

      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 1,
        successfulImports: 1,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Test'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [],
        suggestedDeadline: undefined
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(mockCategoryWithMetadata);

      const progressCallback = jest.fn();
      await processor.processImport(mockRequest, progressCallback);

      // Progress callback should not be called when tracking is disabled
      expect(progressCallback).not.toHaveBeenCalled();
    });

    it('should calculate progress percentage correctly', async () => {
      mockRedNoteImporter.importPosts.mockResolvedValue({
        totalPosts: 4,
        successfulImports: 4,
        failedImports: 0,
        errors: []
      });

      mockCategorizationEngine.categorizePost.mockResolvedValue({
        category: mockCategory,
        confidence: 0.9,
        reasoning: 'Test'
      });

      mockDateExtractionService.extractDates.mockReturnValue({
        dates: [],
        suggestedDeadline: undefined
      });

      mockPostRepository.create.mockResolvedValue(mockPostWithMetadata);
      mockCategoryRepository.findById.mockResolvedValue(mockCategoryWithMetadata);

      const progressUpdates: ImportProgress[] = [];
      const progressCallback = (progress: ImportProgress) => {
        progressUpdates.push({ ...progress });
      };

      await importProcessor.processImport(mockRequest, progressCallback);

      // Check that progress percentage increases over time
      const percentages = progressUpdates.map(p => p.progressPercentage);
      expect(percentages[percentages.length - 1]).toBe(100);
      
      // Should have some intermediate progress values
      const intermediateProgress = percentages.filter(p => p > 0 && p < 100);
      expect(intermediateProgress.length).toBeGreaterThan(0);
    });
  });
});