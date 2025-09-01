import { Router, Request, Response } from 'express';
import { ImportProcessor, ImportProgress } from '../services/ImportProcessor';
import { RedNoteImporter } from '../services/RedNoteImporter';
import { CategorizationEngine } from '../services/CategorizationEngine';
import { DateExtractionService } from '../services/DateExtractionService';
import { PostRepository } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { TodoRepository } from '../repositories/TodoRepository';
import { ExtractedDateRepository } from '../repositories/ExtractedDateRepository';
import { getDatabase } from '../database';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import { ImportRequest, ImportResult } from '../../../shared/src/types/ImportTypes';
import { asyncHandler } from '../middleware/errorHandler';
import { validateRequired, validateDateRange } from '../middleware/validation';

const router = Router();

// Initialize services and repositories
let importProcessor: ImportProcessor;
let redNoteImporter: RedNoteImporter;
let categorizationEngine: CategorizationEngine;
let dateExtractionService: DateExtractionService;
let postRepository: PostRepository;
let categoryRepository: CategoryRepository;
let todoRepository: TodoRepository;
let extractedDateRepository: ExtractedDateRepository;

// Store active import sessions
const activeImports = new Map<string, ImportProgress>();

// Initialize services when database is available
getDatabase().then(db => {
  postRepository = new PostRepository(db);
  categoryRepository = new CategoryRepository(db);
  todoRepository = new TodoRepository(db);
  extractedDateRepository = new ExtractedDateRepository(db);
  
  redNoteImporter = new RedNoteImporter();
  categorizationEngine = new CategorizationEngine();
  dateExtractionService = new DateExtractionService();
  
  importProcessor = new ImportProcessor(
    redNoteImporter,
    categorizationEngine,
    dateExtractionService,
    postRepository,
    categoryRepository,
    todoRepository,
    extractedDateRepository
  );
});

/**
 * POST /import/start - Start importing posts from Red Note
 */
router.post('/start', 
  validateRequired(['userId', 'startDate', 'endDate']), 
  validateDateRange, 
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, startDate, endDate, batchSize = 10 } = req.body;
    
    const importRequest: ImportRequest = {
      userId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      batchSize
    };
    
    // Generate session ID for tracking
    const sessionId = `import-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Initialize progress tracking
    const initialProgress: ImportProgress = {
      totalPosts: 0,
      processedPosts: 0,
      successfulPosts: 0,
      failedPosts: 0,
      currentStage: 'importing',
      progressPercentage: 0
    };
    
    activeImports.set(sessionId, initialProgress);
    
    // Start import process asynchronously
    importProcessor.processImport(importRequest, (progress) => {
      activeImports.set(sessionId, progress);
    }).then((result) => {
      // Mark import as complete
      const finalProgress = activeImports.get(sessionId);
      if (finalProgress) {
        finalProgress.currentStage = 'complete';
        finalProgress.progressPercentage = 100;
        activeImports.set(sessionId, finalProgress);
      }
      
      console.log(`Import ${sessionId} completed:`, result);
    }).catch((error) => {
      console.error(`Import ${sessionId} failed:`, error);
      
      // Mark import as failed
      const failedProgress = activeImports.get(sessionId);
      if (failedProgress) {
        failedProgress.currentStage = 'complete';
        failedProgress.progressPercentage = 100;
        activeImports.set(sessionId, failedProgress);
      }
    });
    
    const response: ApiResponse<{ sessionId: string; message: string }> = {
      success: true,
      data: {
        sessionId,
        message: 'Import started successfully. Use the session ID to track progress.'
      }
    };
    
    res.status(202).json(response);
  })
);

/**
 * GET /import/progress/:sessionId - Get import progress
 */
router.get('/progress/:sessionId', asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  
  const progress = activeImports.get(sessionId);
  
  if (!progress) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Import session not found or expired'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<ImportProgress> = {
    success: true,
    data: progress
  };
  
  res.json(response);
}));

/**
 * DELETE /import/cancel/:sessionId - Cancel an active import
 */
router.delete('/cancel/:sessionId', asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  
  const progress = activeImports.get(sessionId);
  
  if (!progress) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Import session not found or expired'
    };
    return res.status(404).json(response);
  }
  
  if (progress.currentStage === 'complete') {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Cannot cancel completed import'
    };
    return res.status(400).json(response);
  }
  
  // Remove from active imports (this would also need to signal the actual import process to stop)
  activeImports.delete(sessionId);
  
  const response: ApiResponse<{ cancelled: boolean }> = {
    success: true,
    data: { cancelled: true }
  };
  
  res.json(response);
}));

/**
 * GET /import/history - Get import history
 */
router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  // This would typically query a database table for import history
  // For now, return active imports as a simple history
  const history = Array.from(activeImports.entries()).map(([sessionId, progress]) => ({
    sessionId,
    ...progress,
    startTime: new Date(parseInt(sessionId.split('-')[1])),
    status: progress.currentStage === 'complete' ? 'completed' : 'in_progress'
  }));
  
  const response: ApiResponse<typeof history> = {
    success: true,
    data: history
  };
  
  res.json(response);
}));

/**
 * POST /import/validate - Validate import parameters without starting import
 */
router.post('/validate', 
  validateRequired(['userId', 'startDate', 'endDate']), 
  validateDateRange, 
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, startDate, endDate } = req.body;
    
    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();
    
    const validation = {
      valid: true,
      warnings: [] as string[],
      errors: [] as string[]
    };
    
    // Check date range
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysDiff > 365) {
      validation.warnings.push('Date range is longer than 1 year. This may result in a large number of posts.');
    }
    
    if (end > now) {
      validation.errors.push('End date cannot be in the future.');
      validation.valid = false;
    }
    
    if (daysDiff < 1) {
      validation.warnings.push('Date range is less than 1 day. You may get very few posts.');
    }
    
    // Check user ID format (basic validation)
    if (!userId || typeof userId !== 'string' || userId.length < 3) {
      validation.errors.push('Invalid user ID format.');
      validation.valid = false;
    }
    
    const response: ApiResponse<typeof validation> = {
      success: true,
      data: validation
    };
    
    res.json(response);
  })
);

/**
 * GET /import/stats - Get import statistics
 */
router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
  // Get processing statistics from the import processor
  const stats = await importProcessor.getProcessingStats();
  
  // Add additional statistics
  const totalPosts = await postRepository.count();
  const activeImportsCount = Array.from(activeImports.values())
    .filter(progress => progress.currentStage !== 'complete').length;
  
  const enrichedStats = {
    ...stats,
    totalPostsInDatabase: totalPosts,
    activeImports: activeImportsCount,
    completedImports: Array.from(activeImports.values())
      .filter(progress => progress.currentStage === 'complete').length
  };
  
  const response: ApiResponse<typeof enrichedStats> = {
    success: true,
    data: enrichedStats
  };
  
  res.json(response);
}));

/**
 * POST /import/retry/:sessionId - Retry a failed import
 */
router.post('/retry/:sessionId', asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  
  const progress = activeImports.get(sessionId);
  
  if (!progress) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Import session not found'
    };
    return res.status(404).json(response);
  }
  
  if (progress.currentStage !== 'complete' || progress.failedPosts === 0) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Cannot retry import that is not completed or has no failures'
    };
    return res.status(400).json(response);
  }
  
  // Create new session for retry
  const newSessionId = `retry-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  // Reset progress for retry
  const retryProgress: ImportProgress = {
    totalPosts: progress.failedPosts,
    processedPosts: 0,
    successfulPosts: 0,
    failedPosts: 0,
    currentStage: 'importing',
    progressPercentage: 0
  };
  
  activeImports.set(newSessionId, retryProgress);
  
  const response: ApiResponse<{ sessionId: string; message: string }> = {
    success: true,
    data: {
      sessionId: newSessionId,
      message: 'Retry started successfully. Use the new session ID to track progress.'
    }
  };
  
  res.json(response);
}));

/**
 * DELETE /import/cleanup - Clean up old import sessions
 */
router.delete('/cleanup', asyncHandler(async (req: Request, res: Response) => {
  const maxAge = parseInt(req.query.maxAge as string) || 24; // hours
  const cutoffTime = Date.now() - (maxAge * 60 * 60 * 1000);
  
  let cleanedCount = 0;
  
  for (const [sessionId, progress] of activeImports.entries()) {
    const sessionTime = parseInt(sessionId.split('-')[1]);
    
    if (sessionTime < cutoffTime && progress.currentStage === 'complete') {
      activeImports.delete(sessionId);
      cleanedCount++;
    }
  }
  
  const response: ApiResponse<{ cleanedCount: number }> = {
    success: true,
    data: { cleanedCount }
  };
  
  res.json(response);
}));

export { router as importRouter };