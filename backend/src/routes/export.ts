import express from 'express';
import { ExportService, ExportOptions, ExportFormat } from '../services/ExportService';
import { SearchService } from '../services/SearchService';
import { PostRepository } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { TodoRepository } from '../repositories/TodoRepository';
import { ExtractedDateRepository } from '../repositories/ExtractedDateRepository';
import { getDatabase } from '../database';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';

const router = express.Router();

// Helper function to get initialized services
async function getServices() {
  const db = await getDatabase();
  const postRepository = new PostRepository(db);
  const categoryRepository = new CategoryRepository(db);
  const todoRepository = new TodoRepository(db);
  const extractedDateRepository = new ExtractedDateRepository(db);
  const searchService = new SearchService(db, postRepository, categoryRepository, todoRepository);
  const exportService = new ExportService(db, postRepository, categoryRepository, todoRepository, extractedDateRepository, searchService);
  
  return { db, postRepository, categoryRepository, todoRepository, extractedDateRepository, searchService, exportService };
}

/**
 * Export posts with specified format and options
 * POST /api/export
 */
router.post('/', async (req, res) => {
  try {
    const { exportService } = await getServices();

    const options: ExportOptions = {
      format: req.body.format as ExportFormat,
      filters: req.body.filters,
      includeMetadata: req.body.includeMetadata !== false, // Default to true
      includeCategories: req.body.includeCategories !== false, // Default to true
      includeTodos: req.body.includeTodos !== false, // Default to true
      includeExtractedDates: req.body.includeExtractedDates !== false // Default to true
    };

    // Validate export options
    const validationErrors = exportService.validateExportOptions(options);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid export options',
        details: validationErrors
      } as ApiResponse<null>);
    }

    // Track progress if requested
    const trackProgress = req.body.trackProgress === true;
    let progressData: any = null;

    const progressCallback = trackProgress ? (progress: any) => {
      progressData = progress;
      // In a real application, you might emit this via WebSocket or Server-Sent Events
      console.log('Export progress:', progress);
    } : undefined;

    // Perform export
    const result = await exportService.exportPosts(options, progressCallback);

    // Set appropriate headers for file download
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Content-Length', result.size.toString());

    // Send the file content
    res.send(result.content);

  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export posts',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Get export statistics
 * GET /api/export/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const { exportService } = await getServices();

    const stats = await exportService.getExportStats();

    res.json({
      success: true,
      data: stats
    } as ApiResponse<typeof stats>);

  } catch (error) {
    console.error('Export stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get export statistics',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Preview export (returns first few items without full export)
 * POST /api/export/preview
 */
router.post('/preview', async (req, res) => {
  try {
    const { exportService } = await getServices();

    const options: ExportOptions = {
      format: req.body.format as ExportFormat,
      filters: {
        ...req.body.filters,
        limit: 3 // Limit preview to 3 items
      },
      includeMetadata: req.body.includeMetadata !== false,
      includeCategories: req.body.includeCategories !== false,
      includeTodos: req.body.includeTodos !== false,
      includeExtractedDates: req.body.includeExtractedDates !== false
    };

    // Validate export options
    const validationErrors = exportService.validateExportOptions(options);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid export options',
        details: validationErrors
      } as ApiResponse<null>);
    }

    // Perform preview export
    const result = await exportService.exportPosts(options);

    res.json({
      success: true,
      data: {
        filename: result.filename,
        size: result.size,
        mimeType: result.mimeType,
        preview: result.content.substring(0, 1000) + (result.content.length > 1000 ? '...' : ''),
        isPreview: true
      }
    } as ApiResponse<any>);

  } catch (error) {
    console.error('Export preview error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate export preview',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Get supported export formats
 * GET /api/export/formats
 */
router.get('/formats', async (req, res) => {
  try {
    const formats = [
      {
        format: 'json',
        name: 'JSON',
        description: 'JavaScript Object Notation - structured data format',
        mimeType: 'application/json',
        extension: '.json',
        features: ['Full metadata', 'Nested structures', 'Easy to parse']
      },
      {
        format: 'csv',
        name: 'CSV',
        description: 'Comma-Separated Values - spreadsheet compatible format',
        mimeType: 'text/csv',
        extension: '.csv',
        features: ['Spreadsheet compatible', 'Flat structure', 'Wide software support']
      },
      {
        format: 'markdown',
        name: 'Markdown',
        description: 'Human-readable text format with formatting',
        mimeType: 'text/markdown',
        extension: '.md',
        features: ['Human readable', 'Formatted text', 'Easy to share']
      }
    ];

    res.json({
      success: true,
      data: formats
    } as ApiResponse<typeof formats>);

  } catch (error) {
    console.error('Export formats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get export formats',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

export default router;