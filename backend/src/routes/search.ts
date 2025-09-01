import express from 'express';
import { SearchService, SearchFilters } from '../services/SearchService';
import { PostRepository } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { TodoRepository } from '../repositories/TodoRepository';
import { getDatabase } from '../database';
import { ApiResponse, PaginatedResponse } from '../../../shared/src/types/ApiTypes';
import { SearchResult, SearchSuggestion } from '../services/SearchService';

const router = express.Router();

// Helper function to get initialized services
async function getServices() {
  const db = await getDatabase();
  const postRepository = new PostRepository(db);
  const categoryRepository = new CategoryRepository(db);
  const todoRepository = new TodoRepository(db);
  const searchService = new SearchService(db, postRepository, categoryRepository, todoRepository);
  
  return { db, postRepository, categoryRepository, todoRepository, searchService };
}

/**
 * Search posts with filters
 * GET /api/search?query=...&category=...&startDate=...&endDate=...&completed=...&page=...&limit=...
 */
router.get('/', async (req, res) => {
  try {
    const { searchService } = await getServices();
    const filters: SearchFilters = {
      query: req.query.query as string,
      categoryId: req.query.categoryId as string,
      categoryType: req.query.categoryType as any,
      startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
      endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
      completed: req.query.completed ? req.query.completed === 'true' : undefined,
      hasDeadline: req.query.hasDeadline ? req.query.hasDeadline === 'true' : undefined,
      overdue: req.query.overdue ? req.query.overdue === 'true' : undefined,
      priority: req.query.priority ? parseInt(req.query.priority as string) : undefined,
      author: req.query.author as string,
      page: req.query.page ? parseInt(req.query.page as string) : 1,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 20
    };

    // Validate pagination parameters
    if (filters.page && filters.page < 1) {
      return res.status(400).json({
        success: false,
        error: 'Page number must be greater than 0'
      } as ApiResponse<null>);
    }

    if (filters.limit && (filters.limit < 1 || filters.limit > 100)) {
      return res.status(400).json({
        success: false,
        error: 'Limit must be between 1 and 100'
      } as ApiResponse<null>);
    }

    // Validate date parameters
    if (filters.startDate && isNaN(filters.startDate.getTime())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid start date format'
      } as ApiResponse<null>);
    }

    if (filters.endDate && isNaN(filters.endDate.getTime())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid end date format'
      } as ApiResponse<null>);
    }

    const results = await searchService.search(filters);

    res.json({
      success: true,
      data: results
    } as ApiResponse<PaginatedResponse<SearchResult>>);

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to perform search',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Get search suggestions
 * GET /api/search/suggestions?query=...&limit=...
 */
router.get('/suggestions', async (req, res) => {
  try {
    const { searchService } = await getServices();
    const query = req.query.query as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

    if (!query || query.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Query parameter is required'
      } as ApiResponse<null>);
    }

    if (limit < 1 || limit > 50) {
      return res.status(400).json({
        success: false,
        error: 'Limit must be between 1 and 50'
      } as ApiResponse<null>);
    }

    const suggestions = await searchService.getSuggestions(query.trim(), limit);

    res.json({
      success: true,
      data: suggestions
    } as ApiResponse<SearchSuggestion[]>);

  } catch (error) {
    console.error('Search suggestions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get search suggestions',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Get popular filters and search terms
 * GET /api/search/popular
 */
router.get('/popular', async (req, res) => {
  try {
    const { searchService } = await getServices();
    const popularFilters = await searchService.getPopularFilters();

    res.json({
      success: true,
      data: popularFilters
    } as ApiResponse<{
      categories: { name: string; count: number }[];
      authors: { name: string; count: number }[];
      tags: { name: string; count: number }[];
    }>);

  } catch (error) {
    console.error('Popular filters error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get popular filters',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

/**
 * Advanced search with complex filters
 * POST /api/search/advanced
 */
router.post('/advanced', async (req, res) => {
  try {
    const { searchService } = await getServices();
    const filters: SearchFilters = {
      ...req.body,
      startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
      endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
      page: req.body.page || 1,
      limit: req.body.limit || 20
    };

    // Validate the filters
    if (filters.page && filters.page < 1) {
      return res.status(400).json({
        success: false,
        error: 'Page number must be greater than 0'
      } as ApiResponse<null>);
    }

    if (filters.limit && (filters.limit < 1 || filters.limit > 100)) {
      return res.status(400).json({
        success: false,
        error: 'Limit must be between 1 and 100'
      } as ApiResponse<null>);
    }

    const results = await searchService.search(filters);

    res.json({
      success: true,
      data: results
    } as ApiResponse<PaginatedResponse<SearchResult>>);

  } catch (error) {
    console.error('Advanced search error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to perform advanced search',
      details: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

export default router;