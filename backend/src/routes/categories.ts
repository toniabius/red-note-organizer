import { Router, Request, Response } from 'express';
import { CategoryRepository, CategoryWithMetadata } from '../repositories/CategoryRepository';
import { PostRepository } from '../repositories/PostRepository';
import { getDatabase } from '../database';
import { ApiResponse, PaginatedResponse } from '../../../shared/src/types/ApiTypes';
import { CategoryType } from '../../../shared/src/types/PostCategory';
import { asyncHandler } from '../middleware/errorHandler';
import { validateRequired, validatePagination } from '../middleware/validation';

const router = Router();

// Initialize repositories
let categoryRepository: CategoryRepository;
let postRepository: PostRepository;

// Initialize repositories when database is available
getDatabase().then(db => {
  categoryRepository = new CategoryRepository(db);
  postRepository = new PostRepository(db);
});

/**
 * GET /categories - Get all categories with optional filtering
 */
router.get('/', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const type = req.query.type as CategoryType;
  const subcategory = req.query.subcategory as string;
  
  let categories: CategoryWithMetadata[];
  
  if (type) {
    categories = await categoryRepository.findByType(type);
  } else if (subcategory) {
    categories = await categoryRepository.findBySubcategory(subcategory);
  } else {
    categories = await categoryRepository.findAll();
  }
  
  const response: ApiResponse<CategoryWithMetadata[]> = {
    success: true,
    data: categories
  };
  
  res.json(response);
}));

/**
 * GET /categories/stats - Get category usage statistics
 */
router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
  const stats = await categoryRepository.getCategoryStats();
  
  const response: ApiResponse<typeof stats> = {
    success: true,
    data: stats
  };
  
  res.json(response);
}));

/**
 * GET /categories/:id - Get a specific category by ID
 */
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  const category = await categoryRepository.findById(id);
  
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  // Get posts in this category
  const postIds = await categoryRepository.getPostsInCategory(id);
  const posts = [];
  
  for (const postId of postIds) {
    const post = await postRepository.findById(postId);
    if (post) {
      posts.push(post);
    }
  }
  
  const enrichedCategory = {
    ...category,
    posts,
    postCount: posts.length
  };
  
  const response: ApiResponse<typeof enrichedCategory> = {
    success: true,
    data: enrichedCategory
  };
  
  res.json(response);
}));

/**
 * POST /categories - Create a new category
 */
router.post('/', validateRequired(['name', 'type']), asyncHandler(async (req: Request, res: Response) => {
  const { name, type, subcategory, description } = req.body;
  
  // Check if category name already exists
  const exists = await categoryRepository.existsByName(name);
  if (exists) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category name already exists'
    };
    return res.status(400).json(response);
  }
  
  // Validate category type
  const validTypes: CategoryType[] = ['todo', 'info', 'tutorial', 'cute', 'custom'];
  if (!validTypes.includes(type)) {
    const response: ApiResponse<null> = {
      success: false,
      error: `Invalid category type. Must be one of: ${validTypes.join(', ')}`
    };
    return res.status(400).json(response);
  }
  
  const categoryData = {
    id: `category-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name,
    type,
    subcategory,
    description
  };
  
  const category = await categoryRepository.create(categoryData);
  
  const response: ApiResponse<CategoryWithMetadata> = {
    success: true,
    data: category
  };
  
  res.status(201).json(response);
}));

/**
 * PUT /categories/:id - Update a category
 */
router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, type, subcategory, description } = req.body;
  
  // Check if new name conflicts with existing categories (excluding current one)
  if (name) {
    const existing = await categoryRepository.findAll();
    const nameConflict = existing.find(cat => cat.name === name && cat.id !== id);
    if (nameConflict) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Category name already exists'
      };
      return res.status(400).json(response);
    }
  }
  
  // Validate category type if provided
  if (type) {
    const validTypes: CategoryType[] = ['todo', 'info', 'tutorial', 'cute', 'custom'];
    if (!validTypes.includes(type)) {
      const response: ApiResponse<null> = {
        success: false,
        error: `Invalid category type. Must be one of: ${validTypes.join(', ')}`
      };
      return res.status(400).json(response);
    }
  }
  
  const updates = { name, type, subcategory, description };
  
  // Remove undefined values
  Object.keys(updates).forEach(key => {
    if (updates[key as keyof typeof updates] === undefined) {
      delete updates[key as keyof typeof updates];
    }
  });
  
  const category = await categoryRepository.update(id, updates);
  
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<CategoryWithMetadata> = {
    success: true,
    data: category
  };
  
  res.json(response);
}));

/**
 * DELETE /categories/:id - Delete a category
 */
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  // Check if category exists
  const category = await categoryRepository.findById(id);
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  // Check if category has posts assigned
  const postsInCategory = await categoryRepository.getPostsInCategory(id);
  if (postsInCategory.length > 0) {
    const response: ApiResponse<null> = {
      success: false,
      error: `Cannot delete category with ${postsInCategory.length} assigned posts. Please reassign or remove posts first.`
    };
    return res.status(400).json(response);
  }
  
  // Delete the category
  await categoryRepository.delete(id);
  
  const response: ApiResponse<{ deleted: boolean }> = {
    success: true,
    data: { deleted: true }
  };
  
  res.json(response);
}));

/**
 * GET /categories/:id/posts - Get all posts in a category
 */
router.get('/:id/posts', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  
  // Check if category exists
  const category = await categoryRepository.findById(id);
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  const postIds = await categoryRepository.getPostsInCategory(id);
  const total = postIds.length;
  const totalPages = Math.ceil(total / limit);
  
  // Apply pagination
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedPostIds = postIds.slice(startIndex, endIndex);
  
  const posts = [];
  for (const postId of paginatedPostIds) {
    const post = await postRepository.findById(postId);
    if (post) {
      posts.push(post);
    }
  }
  
  const response: ApiResponse<PaginatedResponse<typeof posts[0]>> = {
    success: true,
    data: {
      items: posts,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));



/**
 * POST /categories/cleanup - Remove unused categories
 */
router.post('/cleanup', asyncHandler(async (req: Request, res: Response) => {
  const removedCount = await categoryRepository.removeUnusedCategories();
  
  const response: ApiResponse<{ removedCount: number }> = {
    success: true,
    data: { removedCount }
  };
  
  res.json(response);
}));

/**
 * GET /categories/types - Get available category types
 */
router.get('/types', asyncHandler(async (req: Request, res: Response) => {
  const types: CategoryType[] = ['todo', 'info', 'tutorial', 'cute', 'custom'];
  
  const response: ApiResponse<{ types: CategoryType[] }> = {
    success: true,
    data: { types }
  };
  
  res.json(response);
}));

/**
 * POST /categories/:id/bulk-assign - Bulk assign posts to category
 */
router.post('/:id/bulk-assign', validateRequired(['postIds']), asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { postIds, confidence = 1.0, isManual = true } = req.body;
  
  // Check if category exists
  const category = await categoryRepository.findById(id);
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  if (!Array.isArray(postIds)) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'postIds must be an array'
    };
    return res.status(400).json(response);
  }
  
  const results = [];
  const errors = [];
  
  for (const postId of postIds) {
    try {
      // Check if post exists
      const post = await postRepository.findById(postId);
      if (!post) {
        errors.push({ postId, error: 'Post not found' });
        continue;
      }
      
      const categorization = await categoryRepository.assignCategoryToPost(
        postId,
        id,
        confidence,
        isManual
      );
      
      results.push(categorization);
    } catch (error) {
      errors.push({ 
        postId, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  }
  
  const response: ApiResponse<{ 
    successful: number; 
    failed: number; 
    results: typeof results;
    errors: typeof errors;
  }> = {
    success: true,
    data: {
      successful: results.length,
      failed: errors.length,
      results,
      errors
    }
  };
  
  res.json(response);
}));

/**
 * POST /categories/suggestions - Get category suggestions for posts
 */
router.post('/suggestions', validateRequired(['postIds']), asyncHandler(async (req: Request, res: Response) => {
  const { postIds } = req.body;
  
  if (!Array.isArray(postIds) || postIds.length === 0) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'postIds must be a non-empty array'
    };
    return res.status(400).json(response);
  }
  
  try {
    // Get the posts
    const posts = [];
    for (const postId of postIds) {
      const post = await postRepository.findById(postId);
      if (post) {
        posts.push(post);
      }
    }
    
    if (posts.length === 0) {
      const response: ApiResponse<[]> = {
        success: true,
        data: []
      };
      return res.json(response);
    }
    
    // Get all categories
    const categories = await categoryRepository.findAll();
    
    // Generate suggestions based on content similarity and existing categorizations
    const suggestions = [];
    
    // Analyze content for keywords and patterns
    const combinedContent = posts.map(p => `${p.title} ${p.content}`).join(' ').toLowerCase();
    
    for (const category of categories) {
      let confidence = 0;
      let reasoning = '';
      const similarPosts: string[] = [];
      
      // Get posts already in this category for similarity analysis
      const categoryPostIds = await categoryRepository.getPostsInCategory(category.id);
      const categoryPosts = [];
      
      for (const postId of categoryPostIds.slice(0, 10)) { // Limit to 10 for performance
        const post = await postRepository.findById(postId);
        if (post) {
          categoryPosts.push(post);
        }
      }
      
      if (categoryPosts.length > 0) {
        // Simple keyword-based similarity
        const categoryContent = categoryPosts.map(p => `${p.title} ${p.content}`).join(' ').toLowerCase();
        const categoryWords = categoryContent.split(/\s+/).filter(word => word.length > 3);
        const selectedWords = combinedContent.split(/\s+/).filter(word => word.length > 3);
        
        // Calculate word overlap
        const commonWords = categoryWords.filter(word => selectedWords.includes(word));
        const similarity = commonWords.length / Math.max(categoryWords.length, selectedWords.length);
        
        if (similarity > 0.1) {
          confidence = Math.min(similarity * 2, 0.9); // Cap at 90%
          reasoning = `Similar content patterns found. Common keywords: ${commonWords.slice(0, 5).join(', ')}`;
          similarPosts.push(...categoryPostIds.slice(0, 3));
        }
      }
      
      // Category-specific heuristics
      if (category.type === 'todo') {
        const todoKeywords = ['todo', 'task', 'deadline', 'reminder', 'schedule', 'plan', 'do', 'need to', 'must', 'should'];
        const todoMatches = todoKeywords.filter(keyword => combinedContent.includes(keyword));
        if (todoMatches.length > 0) {
          confidence = Math.max(confidence, 0.7);
          reasoning = `Contains action-oriented keywords: ${todoMatches.join(', ')}`;
        }
      } else if (category.type === 'tutorial') {
        const tutorialKeywords = ['how to', 'tutorial', 'guide', 'step', 'learn', 'teach', 'instruction', 'method', 'way to'];
        const tutorialMatches = tutorialKeywords.filter(keyword => combinedContent.includes(keyword));
        if (tutorialMatches.length > 0) {
          confidence = Math.max(confidence, 0.8);
          reasoning = `Contains instructional keywords: ${tutorialMatches.join(', ')}`;
        }
      } else if (category.type === 'info') {
        const infoKeywords = ['information', 'fact', 'data', 'research', 'study', 'report', 'analysis', 'details'];
        const infoMatches = infoKeywords.filter(keyword => combinedContent.includes(keyword));
        if (infoMatches.length > 0) {
          confidence = Math.max(confidence, 0.6);
          reasoning = `Contains informational keywords: ${infoMatches.join(', ')}`;
        }
      }
      
      // Only include suggestions with reasonable confidence
      if (confidence > 0.3) {
        suggestions.push({
          category,
          confidence,
          reasoning,
          similarPosts
        });
      }
    }
    
    // Sort by confidence and limit results
    suggestions.sort((a, b) => b.confidence - a.confidence);
    const topSuggestions = suggestions.slice(0, 5);
    
    const response: ApiResponse<typeof topSuggestions> = {
      success: true,
      data: topSuggestions
    };
    
    res.json(response);
    
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate suggestions'
    };
    res.status(500).json(response);
  }
}));

export { router as categoriesRouter };