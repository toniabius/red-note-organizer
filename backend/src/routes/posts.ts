import { Router, Request, Response } from 'express';
import { PostRepository, PostSearchOptions } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { TodoRepository } from '../repositories/TodoRepository';
import { ExtractedDateRepository } from '../repositories/ExtractedDateRepository';
import { getDatabase } from '../database';
import { ApiResponse, PaginatedResponse, SearchParams } from '../../../shared/src/types/ApiTypes';
import { PostWithMetadata } from '../repositories/PostRepository';
import { asyncHandler } from '../middleware/errorHandler';
import { validatePagination, validateDateRange, validateRequired } from '../middleware/validation';

const router = Router();

// Initialize repositories
let postRepository: PostRepository;
let categoryRepository: CategoryRepository;
let todoRepository: TodoRepository;
let extractedDateRepository: ExtractedDateRepository;

// Initialize repositories middleware
const ensureRepositories = asyncHandler(async (req: Request, res: Response, next: any) => {
  if (!postRepository) {
    const db = await getDatabase();
    postRepository = new PostRepository(db);
    categoryRepository = new CategoryRepository(db);
    todoRepository = new TodoRepository(db);
    extractedDateRepository = new ExtractedDateRepository(db);
  }
  next();
});

// Apply middleware to all routes
router.use(ensureRepositories);

/**
 * GET /posts - Get all posts with optional filtering and pagination
 */
router.get('/', validatePagination, validateDateRange, asyncHandler(async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;
    
    const searchOptions: PostSearchOptions = {
      query: req.query.query as string,
      startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
      endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
      author: req.query.author as string,
      limit,
      offset
    };
    
    let posts = await postRepository.search(searchOptions);
    
    // If category filter is specified, filter by category type
    if (req.query.category) {
      const categoryType = req.query.category as string;
      const categoriesOfType = await categoryRepository.findByType(categoryType as any);
      
      if (categoriesOfType.length > 0) {
        const postsInCategories = new Set<string>();
        for (const category of categoriesOfType) {
          const postsInCategory = await categoryRepository.getPostsInCategory(category.id);
          postsInCategory.forEach(postId => postsInCategories.add(postId));
        }
        posts = posts.filter(post => postsInCategories.has(post.id));
      }
    }
    
    const total = posts.length;
    const totalPages = Math.ceil(total / limit);
    
    // Enrich posts with category information
    const enrichedPosts = posts.map(post => ({
      ...post,
      TEST_FIELD: 'THIS_IS_A_TEST',
      category: {
        id: 'default',
        name: 'Uncategorized',
        type: 'custom' as const,
        confidence: 0,
        isManual: false
      },
      isCompleted: false,
      deadline: undefined,
      priority: 0,
      customNotes: ''
    }));
    
    const response: ApiResponse<PaginatedResponse<any>> = {
      success: true,
      data: {
        items: enrichedPosts,
        total,
        page,
        limit,
        totalPages
      }
    };
    
    res.json(response);
  } catch (error) {
    console.error('Error in posts route:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}));

/**
 * GET /posts/debug-test - Test endpoint to debug enrichment
 */
router.get('/debug-test', asyncHandler(async (req: Request, res: Response) => {
  try {
    const posts = await postRepository.search({ limit: 1 });
    if (posts.length === 0) {
      return res.json({ success: true, message: 'No posts found' });
    }
    
    const post = posts[0];
    const categories = await categoryRepository.getCategoriesForPost(post.id);
    const todo = await todoRepository.findByPostId(post.id);
    
    res.json({
      success: true,
      data: {
        originalPost: post,
        categories,
        todo,
        enrichedPost: {
          ...post,
          category: categories.length > 0 ? categories[0] : { id: 'default', name: 'Uncategorized', type: 'custom' },
          isCompleted: todo?.isCompleted || false,
          deadline: todo?.deadline,
          priority: todo?.priority || 0,
          customNotes: todo?.customNotes || ''
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    });
  }
}));

/**
 * GET /posts/:id - Get a specific post by ID
 */
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  const post = await postRepository.findById(id);
  
  if (!post) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Post not found'
    };
    return res.status(404).json(response);
  }
  
  // Get associated categories
  const categories = await categoryRepository.getCategoriesForPost(id);
  
  // Get todo information if it's a todo post
  const todoInfo = await todoRepository.findByPostId(id);
  
  // Get extracted dates
  const extractedDates = await extractedDateRepository.findByPostId(id);
  
  const enrichedPost = {
    ...post,
    categories,
    todoInfo,
    extractedDates: extractedDates.map(ed => ({
      date: ed.date,
      confidence: ed.confidence,
      context: ed.context,
      type: ed.type
    }))
  };
  
  const response: ApiResponse<typeof enrichedPost> = {
    success: true,
    data: enrichedPost
  };
  
  res.json(response);
}));

/**
 * POST /posts - Create a new post
 */
router.post('/', validateRequired(['title', 'content', 'author', 'sourceUrl']), asyncHandler(async (req: Request, res: Response) => {
  const postData = {
    id: req.body.id || `post-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    title: req.body.title,
    content: req.body.content,
    author: req.body.author,
    publishDate: req.body.publishDate ? new Date(req.body.publishDate) : new Date(),
    saveDate: req.body.saveDate ? new Date(req.body.saveDate) : new Date(),
    sourceUrl: req.body.sourceUrl,
    images: req.body.images || [],
    tags: req.body.tags || []
  };
  
  const post = await postRepository.create(postData);
  
  const response: ApiResponse<PostWithMetadata> = {
    success: true,
    data: post
  };
  
  res.status(201).json(response);
}));

/**
 * PUT /posts/:id - Update a post
 */
router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  const updates = {
    title: req.body.title,
    content: req.body.content,
    author: req.body.author,
    publishDate: req.body.publishDate ? new Date(req.body.publishDate) : undefined,
    saveDate: req.body.saveDate ? new Date(req.body.saveDate) : undefined,
    sourceUrl: req.body.sourceUrl,
    images: req.body.images,
    tags: req.body.tags
  };
  
  // Remove undefined values
  Object.keys(updates).forEach(key => {
    if (updates[key as keyof typeof updates] === undefined) {
      delete updates[key as keyof typeof updates];
    }
  });
  
  const post = await postRepository.update(id, updates);
  
  if (!post) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Post not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<PostWithMetadata> = {
    success: true,
    data: post
  };
  
  res.json(response);
}));

/**
 * DELETE /posts/:id - Delete a post
 */
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  // Check if post exists
  const exists = await postRepository.exists(id);
  if (!exists) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Post not found'
    };
    return res.status(404).json(response);
  }
  
  // Delete associated data first
  await todoRepository.delete(id);
  await extractedDateRepository.deleteByPostId(id);
  
  // Remove category assignments
  const categories = await categoryRepository.getCategoriesForPost(id);
  for (const category of categories) {
    await categoryRepository.removeCategoryFromPost(id, category.id);
  }
  
  // Delete the post
  await postRepository.delete(id);
  
  const response: ApiResponse<{ deleted: boolean }> = {
    success: true,
    data: { deleted: true }
  };
  
  res.json(response);
}));

/**
 * POST /posts/:id/categorize - Assign category to post
 */
router.post('/:id/categorize', validateRequired(['categoryId']), asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { categoryId, confidence = 1.0, isManual = true } = req.body;
  
  // Check if post exists
  const post = await postRepository.findById(id);
  if (!post) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Post not found'
    };
    return res.status(404).json(response);
  }
  
  // Check if category exists
  const category = await categoryRepository.findById(categoryId);
  if (!category) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category not found'
    };
    return res.status(404).json(response);
  }
  
  const categorization = await categoryRepository.assignCategoryToPost(
    id,
    categoryId,
    confidence,
    isManual
  );
  
  // If it's a todo category, create todo item if it doesn't exist
  if (category.type === 'todo') {
    const existingTodo = await todoRepository.findByPostId(id);
    if (!existingTodo) {
      await todoRepository.create({
        postId: id,
        priority: 0,
        customNotes: ''
      });
    }
  }
  
  const response: ApiResponse<typeof categorization> = {
    success: true,
    data: categorization
  };
  
  res.json(response);
}));

/**
 * DELETE /posts/:id/categorize/:categoryId - Remove category from post
 */
router.delete('/:id/categorize/:categoryId', asyncHandler(async (req: Request, res: Response) => {
  const { id, categoryId } = req.params;
  
  const removed = await categoryRepository.removeCategoryFromPost(id, categoryId);
  
  if (!removed) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Category assignment not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<{ removed: boolean }> = {
    success: true,
    data: { removed: true }
  };
  
  res.json(response);
}));

/**
 * GET /posts/search - Advanced search with filters
 */
router.get('/search', validatePagination, validateDateRange, asyncHandler(async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  const searchOptions: PostSearchOptions = {
    query: req.query.q as string,
    startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
    endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
    author: req.query.author as string,
    limit,
    offset
  };
  
  const posts = await postRepository.search(searchOptions);
  
  // If category filter is specified, filter by category
  if (req.query.category) {
    const categoryId = req.query.category as string;
    const postsInCategory = await categoryRepository.getPostsInCategory(categoryId);
    const filteredPosts = posts.filter(post => postsInCategory.includes(post.id));
    
    const total = filteredPosts.length;
    const totalPages = Math.ceil(total / limit);
    
    const response: ApiResponse<PaginatedResponse<PostWithMetadata>> = {
      success: true,
      data: {
        items: filteredPosts,
        total,
        page,
        limit,
        totalPages
      }
    };
    
    return res.json(response);
  }
  
  const total = await postRepository.count();
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<PostWithMetadata>> = {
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

export { router as postsRouter };