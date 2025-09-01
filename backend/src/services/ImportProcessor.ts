import { RedNoteImporter } from './RedNoteImporter';
import { CategorizationEngine } from './CategorizationEngine';
import { DateExtractionService } from './DateExtractionService';
import { PostRepository } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { TodoRepository } from '../repositories/TodoRepository';
import { ExtractedDateRepository } from '../repositories/ExtractedDateRepository';
import { RedNotePost, CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ImportRequest, ImportResult, ImportError } from '../../../shared/src/types/ImportTypes';
import { PostCategory } from '../../../shared/src/types/PostCategory';

/**
 * Configuration for import processing
 */
interface ImportProcessorConfig {
  /** Batch size for processing posts */
  batchSize: number;
  /** Whether to enable progress tracking */
  enableProgressTracking: boolean;
  /** Maximum number of concurrent processing operations */
  maxConcurrency: number;
  /** Whether to validate imported data */
  validateData: boolean;
}

/**
 * Progress information for import operations
 */
export interface ImportProgress {
  /** Total number of posts to process */
  totalPosts: number;
  /** Number of posts processed so far */
  processedPosts: number;
  /** Number of successfully processed posts */
  successfulPosts: number;
  /** Number of failed posts */
  failedPosts: number;
  /** Current processing stage */
  currentStage: 'importing' | 'categorizing' | 'extracting_dates' | 'saving' | 'complete';
  /** Progress percentage (0-100) */
  progressPercentage: number;
  /** Estimated time remaining in milliseconds */
  estimatedTimeRemaining?: number;
  /** Current batch being processed */
  currentBatch?: number;
  /** Total number of batches */
  totalBatches?: number;
}

/**
 * Callback function for progress updates
 */
export type ProgressCallback = (progress: ImportProgress) => void;

/**
 * Detailed processing result for a single post
 */
interface PostProcessingResult {
  /** Original post data */
  post: RedNotePost;
  /** Whether processing was successful */
  success: boolean;
  /** Assigned category (if successful) */
  category?: PostCategory;
  /** Extracted dates (if any) */
  extractedDates?: Date[];
  /** Error information (if failed) */
  error?: ImportError;
  /** Processing time in milliseconds */
  processingTime: number;
}

/**
 * Service for orchestrating the complete import and processing pipeline
 */
export class ImportProcessor {
  private config: ImportProcessorConfig;
  private redNoteImporter: RedNoteImporter;
  private categorizationEngine: CategorizationEngine;
  private dateExtractionService: DateExtractionService;
  private postRepository: PostRepository;
  private categoryRepository: CategoryRepository;
  private todoRepository: TodoRepository;
  private extractedDateRepository: ExtractedDateRepository;

  constructor(
    redNoteImporter: RedNoteImporter,
    categorizationEngine: CategorizationEngine,
    dateExtractionService: DateExtractionService,
    postRepository: PostRepository,
    categoryRepository: CategoryRepository,
    todoRepository: TodoRepository,
    extractedDateRepository: ExtractedDateRepository,
    config: Partial<ImportProcessorConfig> = {}
  ) {
    this.config = {
      batchSize: config.batchSize || 10,
      enableProgressTracking: config.enableProgressTracking !== false,
      maxConcurrency: config.maxConcurrency || 3,
      validateData: config.validateData !== false,
      ...config
    };

    this.redNoteImporter = redNoteImporter;
    this.categorizationEngine = categorizationEngine;
    this.dateExtractionService = dateExtractionService;
    this.postRepository = postRepository;
    this.categoryRepository = categoryRepository;
    this.todoRepository = todoRepository;
    this.extractedDateRepository = extractedDateRepository;
  }

  /**
   * Process complete import pipeline with progress tracking
   */
  async processImport(
    request: ImportRequest,
    progressCallback?: ProgressCallback
  ): Promise<ImportResult> {
    const startTime = Date.now();
    let progress: ImportProgress = {
      totalPosts: 0,
      processedPosts: 0,
      successfulPosts: 0,
      failedPosts: 0,
      currentStage: 'importing',
      progressPercentage: 0
    };

    try {
      console.log(`Starting import processing for user ${request.userId}`);
      
      // Stage 1: Import posts from Red Note
      this.updateProgress(progress, { currentStage: 'importing' }, progressCallback);
      
      const importResult = await this.redNoteImporter.importPosts(request);
      if (importResult.totalPosts === 0) {
        console.log('No posts found to import');
        return importResult;
      }

      // For this implementation, we'll simulate getting the posts
      // In a real implementation, the importer would return the actual posts
      const mockPosts = this.generateMockPosts(importResult.successfulImports);
      
      progress.totalPosts = mockPosts.length;
      progress.totalBatches = Math.ceil(mockPosts.length / this.config.batchSize);
      
      console.log(`Processing ${mockPosts.length} posts in ${progress.totalBatches} batches`);

      // Stage 2: Process posts in batches
      const processedResults: PostProcessingResult[] = [];
      
      for (let i = 0; i < mockPosts.length; i += this.config.batchSize) {
        const batch = mockPosts.slice(i, i + this.config.batchSize);
        const batchNumber = Math.floor(i / this.config.batchSize) + 1;
        
        progress.currentBatch = batchNumber;
        this.updateProgress(progress, { currentStage: 'categorizing' }, progressCallback);
        
        console.log(`Processing batch ${batchNumber}/${progress.totalBatches} (${batch.length} posts)`);
        
        const batchResults = await this.processBatch(batch, progress, progressCallback);
        processedResults.push(...batchResults);
        
        progress.processedPosts += batch.length;
        progress.successfulPosts += batchResults.filter(r => r.success).length;
        progress.failedPosts += batchResults.filter(r => !r.success).length;
        
        this.updateProgress(progress, {}, progressCallback);
      }

      // Stage 3: Save processed posts to database
      this.updateProgress(progress, { currentStage: 'saving' }, progressCallback);
      
      const saveResults = await this.saveProcessedPosts(processedResults);
      
      // Stage 4: Complete
      this.updateProgress(progress, { 
        currentStage: 'complete',
        progressPercentage: 100
      }, progressCallback);

      const processingTime = Date.now() - startTime;
      console.log(`Import processing completed in ${processingTime}ms`);
      console.log(`Successfully processed: ${progress.successfulPosts}, Failed: ${progress.failedPosts}`);

      return {
        totalPosts: progress.totalPosts,
        successfulImports: saveResults.successful,
        failedImports: saveResults.failed,
        errors: saveResults.errors
      };

    } catch (error) {
      console.error('Import processing failed:', error);
      const importError: ImportError = {
        message: error instanceof Error ? error.message : 'Unknown processing error',
        code: 'PROCESSING_FAILED'
      };
      
      return {
        totalPosts: progress.totalPosts,
        successfulImports: progress.successfulPosts,
        failedImports: progress.failedPosts + 1,
        errors: [importError]
      };
    }
  }

  /**
   * Process a batch of posts with categorization and date extraction
   */
  private async processBatch(
    posts: RedNotePost[],
    progress: ImportProgress,
    progressCallback?: ProgressCallback
  ): Promise<PostProcessingResult[]> {
    const results: PostProcessingResult[] = [];
    
    // Process posts with limited concurrency
    const chunks = this.chunkArray(posts, this.config.maxConcurrency);
    
    for (const chunk of chunks) {
      const chunkPromises = chunk.map(post => this.processPost(post));
      const chunkResults = await Promise.all(chunkPromises);
      results.push(...chunkResults);
      
      // Update progress for this chunk
      const processed = results.length;
      const batchProgress = Math.round((processed / posts.length) * 100);
      console.log(`Batch progress: ${processed}/${posts.length} (${batchProgress}%)`);
    }
    
    return results;
  }

  /**
   * Process a single post with categorization and date extraction
   */
  private async processPost(post: RedNotePost): Promise<PostProcessingResult> {
    const startTime = Date.now();
    
    try {
      console.log(`Processing post: ${post.id}`);
      
      // Validate post data if enabled
      if (this.config.validateData) {
        this.validatePost(post);
      }

      // Stage 1: Categorize the post
      const categoryPrediction = await this.categorizationEngine.categorizePost(post);
      const category = categoryPrediction.category;
      
      console.log(`Post ${post.id} categorized as: ${category.name} (confidence: ${categoryPrediction.confidence})`);

      // Stage 2: Extract dates from post content
      const dateExtractionResult = await this.dateExtractionService.extractDates(post.content);
      const extractedDates = dateExtractionResult.dates.map(d => d.date);
      
      if (extractedDates.length > 0) {
        console.log(`Extracted ${extractedDates.length} dates from post ${post.id}`);
      }

      const processingTime = Date.now() - startTime;
      
      return {
        post,
        success: true,
        category,
        extractedDates,
        processingTime
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`Failed to process post ${post.id}:`, error);
      
      const importError: ImportError = {
        postId: post.id,
        message: error instanceof Error ? error.message : 'Unknown processing error',
        code: 'POST_PROCESSING_FAILED'
      };

      return {
        post,
        success: false,
        error: importError,
        processingTime
      };
    }
  }

  /**
   * Save processed posts to database
   */
  private async saveProcessedPosts(results: PostProcessingResult[]): Promise<{
    successful: number;
    failed: number;
    errors: ImportError[];
  }> {
    let successful = 0;
    let failed = 0;
    const errors: ImportError[] = [];

    console.log(`Saving ${results.length} processed posts to database`);

    for (const result of results) {
      if (!result.success) {
        failed++;
        if (result.error) {
          errors.push(result.error);
        }
        continue;
      }

      try {
        // Save the post
        await this.postRepository.create(result.post);
        
        // Save category assignment
        if (result.category) {
          // Ensure category exists
          const existingCategory = await this.categoryRepository.findById(result.category.id);
          if (!existingCategory) {
            await this.categoryRepository.create(result.category);
          }
        }

        // Save extracted dates
        if (result.extractedDates && result.extractedDates.length > 0) {
          for (const date of result.extractedDates) {
            await this.extractedDateRepository.create(result.post.id, {
              date: date,
              confidence: 0.8, // Default confidence
              context: 'Auto-extracted during import',
              type: 'event'
            });
          }
        }

        // If it's a todo category, create todo item
        if (result.category?.type === 'todo') {
          await this.todoRepository.create({
            postId: result.post.id,
            deadline: result.extractedDates?.[0], // Use first extracted date as deadline
            priority: 0,
            customNotes: ''
          });
        }

        successful++;
        console.log(`Successfully saved post: ${result.post.id}`);

      } catch (error) {
        failed++;
        const saveError: ImportError = {
          postId: result.post.id,
          message: error instanceof Error ? error.message : 'Failed to save post',
          code: 'SAVE_FAILED'
        };
        errors.push(saveError);
        console.error(`Failed to save post ${result.post.id}:`, error);
      }
    }

    console.log(`Save completed: ${successful} successful, ${failed} failed`);
    return { successful, failed, errors };
  }

  /**
   * Validate post data
   */
  private validatePost(post: RedNotePost): void {
    if (!post.id) {
      throw new Error('Post ID is required');
    }
    if (!post.sourceUrl) {
      throw new Error('Post source URL is required');
    }
    if (!post.content && !post.title) {
      throw new Error('Post must have either content or title');
    }
  }

  /**
   * Generate mock posts for testing (replace with actual import data)
   */
  private generateMockPosts(count: number): RedNotePost[] {
    const posts: RedNotePost[] = [];
    
    for (let i = 1; i <= count; i++) {
      posts.push({
        id: `mock-post-${i}`,
        title: `Mock Post ${i}`,
        content: `This is mock content for post ${i}. It contains some sample text for testing categorization and date extraction.`,
        author: `author${i}`,
        publishDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Random date within last 30 days
        saveDate: new Date(),
        sourceUrl: `https://xiaohongshu.com/mock-post-${i}`,
        images: [],
        tags: [`tag${i}`]
      });
    }
    
    return posts;
  }

  /**
   * Update progress and notify callback
   */
  private updateProgress(
    progress: ImportProgress,
    updates: Partial<ImportProgress>,
    callback?: ProgressCallback
  ): void {
    Object.assign(progress, updates);
    
    // Calculate progress percentage
    if (progress.totalPosts > 0) {
      progress.progressPercentage = Math.round((progress.processedPosts / progress.totalPosts) * 100);
    }
    
    if (callback && this.config.enableProgressTracking) {
      callback(progress);
    }
  }

  /**
   * Split array into chunks of specified size
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * Get processing statistics
   */
  async getProcessingStats(): Promise<{
    totalPostsProcessed: number;
    averageProcessingTime: number;
    categoryDistribution: Record<string, number>;
    errorRate: number;
  }> {
    // This would typically query the database for actual statistics
    // For now, return mock data
    return {
      totalPostsProcessed: 0,
      averageProcessingTime: 0,
      categoryDistribution: {},
      errorRate: 0
    };
  }
}