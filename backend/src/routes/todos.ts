import { Router, Request, Response } from 'express';
import { TodoRepository, TodoItem, TodoSearchOptions } from '../repositories/TodoRepository';
import { PostRepository } from '../repositories/PostRepository';
import { CategoryRepository } from '../repositories/CategoryRepository';
import { getDatabase } from '../database';
import { ApiResponse, PaginatedResponse } from '../../../shared/src/types/ApiTypes';
import { asyncHandler } from '../middleware/errorHandler';
import { validateRequired, validatePagination } from '../middleware/validation';

const router = Router();

// Initialize repositories
let todoRepository: TodoRepository;
let postRepository: PostRepository;
let categoryRepository: CategoryRepository;

// Initialize repositories middleware
const ensureRepositories = asyncHandler(async (req: Request, res: Response, next: any) => {
  if (!todoRepository) {
    const db = await getDatabase();
    todoRepository = new TodoRepository(db);
    postRepository = new PostRepository(db);
    categoryRepository = new CategoryRepository(db);
  }
  next();
});

// Apply middleware to all routes
router.use(ensureRepositories);

/**
 * GET /todos/completed - Get all completed todos
 */
router.get('/completed', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  const todos = await todoRepository.search({
    isCompleted: true,
    limit,
    offset
  });
  
  // Enrich with post information
  const enrichedTodos = [];
  for (const todo of todos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  const completedTodos = await todoRepository.getCompleted();
  const total = completedTodos.length;
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * GET /todos/pending - Get all pending todos
 */
router.get('/pending', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  const todos = await todoRepository.search({
    isCompleted: false,
    limit,
    offset
  });
  
  // Enrich with post information
  const enrichedTodos = [];
  for (const todo of todos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  const pendingTodos = await todoRepository.getPending();
  const total = pendingTodos.length;
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * GET /todos/overdue - Get all overdue todos
 */
router.get('/overdue', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  const todos = await todoRepository.search({
    overdue: true,
    limit,
    offset
  });
  
  // Enrich with post information
  const enrichedTodos = [];
  for (const todo of todos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  const overdueTodos = await todoRepository.getOverdue();
  const total = overdueTodos.length;
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * GET /todos/upcoming - Get todos with upcoming deadlines
 */
router.get('/upcoming', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const days = parseInt(req.query.days as string) || 7;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  
  const todos = await todoRepository.getUpcoming(days);
  
  // Apply pagination
  const total = todos.length;
  const totalPages = Math.ceil(total / limit);
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedTodos = todos.slice(startIndex, endIndex);
  
  // Enrich with post information
  const enrichedTodos = [];
  for (const todo of paginatedTodos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * GET /todos/stats - Get todo statistics
 */
router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
  const stats = await todoRepository.getStats();
  
  const response: ApiResponse<typeof stats> = {
    success: true,
    data: stats
  };
  
  res.json(response);
}));

/**
 * GET /todos/priority/:priority - Get todos by priority level
 */
router.get('/priority/:priority', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const priority = parseInt(req.params.priority);
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  if (isNaN(priority) || priority < 0 || priority > 10) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Priority must be a number between 0 and 10'
    };
    return res.status(400).json(response);
  }
  
  const todos = await todoRepository.search({
    priority,
    limit,
    offset
  });
  
  // Enrich with post information
  const enrichedTodos = [];
  for (const todo of todos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  const priorityTodos = await todoRepository.getByPriority(priority);
  const total = priorityTodos.length;
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * POST /todos/bulk-complete - Mark multiple todos as completed
 */
router.post('/bulk-complete', validateRequired(['postIds']), asyncHandler(async (req: Request, res: Response) => {
  const { postIds } = req.body;
  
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
      const todo = await todoRepository.markCompleted(postId);
      if (todo) {
        results.push(todo);
      } else {
        errors.push({ postId, error: 'Todo not found' });
      }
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
 * POST /todos/bulk-update-priority - Update priority for multiple todos
 */
router.post('/bulk-update-priority', validateRequired(['postIds', 'priority']), asyncHandler(async (req: Request, res: Response) => {
  const { postIds, priority } = req.body;
  
  if (!Array.isArray(postIds)) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'postIds must be an array'
    };
    return res.status(400).json(response);
  }
  
  if (typeof priority !== 'number' || priority < 0 || priority > 10) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Priority must be a number between 0 and 10'
    };
    return res.status(400).json(response);
  }
  
  const results = [];
  const errors = [];
  
  for (const postId of postIds) {
    try {
      const todo = await todoRepository.update(postId, { priority });
      if (todo) {
        results.push(todo);
      } else {
        errors.push({ postId, error: 'Todo not found' });
      }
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
 * GET /todos - Get all todo items with optional filtering and pagination
 */
router.get('/', validatePagination, asyncHandler(async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  
  const searchOptions: TodoSearchOptions = {
    isCompleted: req.query.completed !== undefined ? req.query.completed === 'true' : undefined,
    hasDeadline: req.query.hasDeadline !== undefined ? req.query.hasDeadline === 'true' : undefined,
    overdue: req.query.overdue === 'true',
    priority: req.query.priority ? parseInt(req.query.priority as string) : undefined,
    limit,
    offset
  };
  
  const todos = await todoRepository.search(searchOptions);
  
  // Enrich todos with post information
  const enrichedTodos = [];
  for (const todo of todos) {
    const post = await postRepository.findById(todo.postId);
    enrichedTodos.push({
      ...todo,
      post: post ? {
        id: post.id,
        title: post.title,
        content: post.content.substring(0, 200) + (post.content.length > 200 ? '...' : ''),
        author: post.author,
        sourceUrl: post.sourceUrl
      } : null
    });
  }
  
  // Get total count for pagination
  const allTodos = await todoRepository.findAll();
  const total = allTodos.length;
  const totalPages = Math.ceil(total / limit);
  
  const response: ApiResponse<PaginatedResponse<typeof enrichedTodos[0]>> = {
    success: true,
    data: {
      items: enrichedTodos,
      total,
      page,
      limit,
      totalPages
    }
  };
  
  res.json(response);
}));

/**
 * GET /todos/test - Test route
 */
router.get('/test', asyncHandler(async (req: Request, res: Response) => {
  res.json({ success: true, message: 'Test route works' });
}));

/**
 * POST /todos/standalone - Create a standalone todo item
 */
router.post('/standalone', asyncHandler(async (req: Request, res: Response) => {
  const { title, content, deadline, priority = 1 } = req.body;
  
  // First create a post for this todo
  const postData = {
    id: '', // Will be generated by the repository
    title,
    content,
    author: 'User', // Default author for standalone todos
    sourceUrl: '', // No source URL for standalone todos
    publishDate: new Date(),
    saveDate: new Date(),
    images: []
  };
  
  const post = await postRepository.create(postData);
  
  // Then create the todo item
  const todoData = {
    postId: post.id,
    deadline: deadline ? new Date(deadline) : undefined,
    priority: Math.max(1, Math.min(3, priority)), // Clamp priority between 1-3 for UI
    customNotes: ''
  };
  
  const todo = await todoRepository.create(todoData);
  
  // Ensure post is categorized as todo
  const todoCategories = await categoryRepository.findByType('todo');
  if (todoCategories.length > 0) {
    await categoryRepository.assignCategoryToPost(post.id, todoCategories[0].id, 1.0, true);
  }
  
  // Return enriched todo with post data
  const enrichedTodo = {
    ...todo,
    title: post.title,
    content: post.content,
    author: post.author,
    sourceUrl: post.sourceUrl,
    saveDate: post.saveDate
  };
  
  const response: ApiResponse<typeof enrichedTodo> = {
    success: true,
    data: enrichedTodo
  };
  
  res.status(201).json(response);
}));

/**
 * GET /todos/:postId - Get todo item by post ID
 */
router.get('/:postId', asyncHandler(async (req: Request, res: Response) => {
  const { postId } = req.params;
  
  const todo = await todoRepository.findByPostId(postId);
  
  if (!todo) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item not found'
    };
    return res.status(404).json(response);
  }
  
  // Get associated post information
  const post = await postRepository.findById(postId);
  
  const enrichedTodo = {
    ...todo,
    post
  };
  
  const response: ApiResponse<typeof enrichedTodo> = {
    success: true,
    data: enrichedTodo
  };
  
  res.json(response);
}));



/**
 * POST /todos - Create a new todo item
 */
router.post('/', validateRequired(['postId']), asyncHandler(async (req: Request, res: Response) => {
  const { postId, deadline, priority = 0, customNotes = '' } = req.body;
  
  // Check if post exists
  const post = await postRepository.findById(postId);
  if (!post) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Post not found'
    };
    return res.status(404).json(response);
  }
  
  // Check if todo already exists for this post
  const existingTodo = await todoRepository.findByPostId(postId);
  if (existingTodo) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item already exists for this post'
    };
    return res.status(400).json(response);
  }
  
  const todoData = {
    postId,
    deadline: deadline ? new Date(deadline) : undefined,
    priority: Math.max(0, Math.min(10, priority)), // Clamp priority between 0-10
    customNotes
  };
  
  const todo = await todoRepository.create(todoData);
  
  // Ensure post is categorized as todo
  const todoCategories = await categoryRepository.findByType('todo');
  if (todoCategories.length > 0) {
    await categoryRepository.assignCategoryToPost(postId, todoCategories[0].id, 1.0, true);
  }
  
  const response: ApiResponse<TodoItem> = {
    success: true,
    data: todo
  };
  
  res.status(201).json(response);
}));

/**
 * PUT /todos/:postId - Update a todo item
 */
router.put('/:postId', asyncHandler(async (req: Request, res: Response) => {
  const { postId } = req.params;
  const { title, content, isCompleted, deadline, priority, customNotes } = req.body;
  
  // Update post data if title or content provided
  if (title !== undefined || content !== undefined) {
    const post = await postRepository.findById(postId);
    if (post) {
      const postUpdates: any = {};
      if (title !== undefined) postUpdates.title = title;
      if (content !== undefined) postUpdates.content = content;
      await postRepository.update(postId, postUpdates);
    }
  }
  
  const updates: Partial<TodoItem> = {};
  
  if (isCompleted !== undefined) {
    updates.isCompleted = Boolean(isCompleted);
    if (updates.isCompleted) {
      updates.completedAt = new Date();
    } else {
      updates.completedAt = undefined;
    }
  }
  
  if (deadline !== undefined) {
    updates.deadline = deadline ? new Date(deadline) : undefined;
  }
  
  if (priority !== undefined) {
    updates.priority = Math.max(1, Math.min(3, priority)); // Clamp priority between 1-3 for UI
  }
  
  if (customNotes !== undefined) {
    updates.customNotes = customNotes;
  }
  
  const todo = await todoRepository.update(postId, updates);
  
  if (!todo) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item not found'
    };
    return res.status(404).json(response);
  }
  
  // Get updated post data
  const post = await postRepository.findById(postId);
  const enrichedTodo = {
    ...todo,
    title: post?.title || '',
    content: post?.content || '',
    author: post?.author || '',
    sourceUrl: post?.sourceUrl || '',
    saveDate: post?.saveDate || new Date()
  };
  
  const response: ApiResponse<typeof enrichedTodo> = {
    success: true,
    data: enrichedTodo
  };
  
  res.json(response);
}));

/**
 * POST /todos/:postId/complete - Mark todo as completed
 */
router.post('/:postId/complete', asyncHandler(async (req: Request, res: Response) => {
  const { postId } = req.params;
  
  const todo = await todoRepository.markCompleted(postId);
  
  if (!todo) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<TodoItem> = {
    success: true,
    data: todo
  };
  
  res.json(response);
}));

/**
 * POST /todos/:postId/incomplete - Mark todo as incomplete
 */
router.post('/:postId/incomplete', asyncHandler(async (req: Request, res: Response) => {
  const { postId } = req.params;
  
  const todo = await todoRepository.markIncomplete(postId);
  
  if (!todo) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<TodoItem> = {
    success: true,
    data: todo
  };
  
  res.json(response);
}));

/**
 * DELETE /todos/:postId - Delete a todo item
 */
router.delete('/:postId', asyncHandler(async (req: Request, res: Response) => {
  const { postId } = req.params;
  
  const deleted = await todoRepository.delete(postId);
  
  if (!deleted) {
    const response: ApiResponse<null> = {
      success: false,
      error: 'Todo item not found'
    };
    return res.status(404).json(response);
  }
  
  const response: ApiResponse<{ deleted: boolean }> = {
    success: true,
    data: { deleted: true }
  };
  
  res.json(response);
}));



export { router as todosRouter };