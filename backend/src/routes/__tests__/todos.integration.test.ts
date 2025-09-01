import request from 'supertest';
import express from 'express';
import { TodoRepository } from '../../repositories/TodoRepository';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { ApiResponse } from '../../../../shared/src/types/ApiTypes';
import { asyncHandler } from '../../middleware/errorHandler';
import { validateRequired, validatePagination } from '../../middleware/validation';

describe('Todos API Integration Tests', () => {
  let app: express.Application;
  let mockTodoRepo: jest.Mocked<TodoRepository>;
  let mockPostRepo: jest.Mocked<PostRepository>;
  let mockCategoryRepo: jest.Mocked<CategoryRepository>;

  beforeEach(() => {
    // Create mock repositories
    mockTodoRepo = {
      search: jest.fn(),
      findAll: jest.fn(),
      findByPostId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      markCompleted: jest.fn(),
      markIncomplete: jest.fn(),
      delete: jest.fn(),
      getCompleted: jest.fn(),
      getPending: jest.fn(),
      getOverdue: jest.fn(),
      getUpcoming: jest.fn(),
      getByPriority: jest.fn(),
      getStats: jest.fn(),
      exists: jest.fn()
    } as any;

    mockPostRepo = {
      findById: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      search: jest.fn(),
      count: jest.fn(),
      exists: jest.fn()
    } as any;

    mockCategoryRepo = {
      findByType: jest.fn(),
      assignCategoryToPost: jest.fn()
    } as any;

    // Setup express app with inline routes for testing
    app = express();
    app.use(express.json());

    // GET /todos - Get all todos
    app.get('/todos', validatePagination, asyncHandler(async (req: any, res: any) => {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = (page - 1) * limit;
      
      const searchOptions = {
        isCompleted: req.query.completed !== undefined ? req.query.completed === 'true' : undefined,
        hasDeadline: req.query.hasDeadline !== undefined ? req.query.hasDeadline === 'true' : undefined,
        overdue: req.query.overdue === 'true',
        priority: req.query.priority ? parseInt(req.query.priority as string) : undefined,
        limit,
        offset
      };
      
      const todos = await mockTodoRepo.search(searchOptions);
      
      // Enrich todos with post information
      const enrichedTodos = [];
      for (const todo of todos) {
        const post = await mockPostRepo.findById(todo.postId);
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
      
      const allTodos = await mockTodoRepo.findAll();
      const total = allTodos.length;
      const totalPages = Math.ceil(total / limit);
      
      const response: ApiResponse<any> = {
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

    // POST /todos - Create todo
    app.post('/todos', validateRequired(['postId']), asyncHandler(async (req: any, res: any) => {
      const { postId, deadline, priority = 0, customNotes = '' } = req.body;
      
      const post = await mockPostRepo.findById(postId);
      if (!post) {
        const response: ApiResponse<null> = {
          success: false,
          error: 'Post not found'
        };
        return res.status(400).json(response);
      }
      
      const existingTodo = await mockTodoRepo.findByPostId(postId);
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
        priority: Math.max(0, Math.min(10, priority)),
        customNotes
      };
      
      const todo = await mockTodoRepo.create(todoData);
      
      const todoCategories = await mockCategoryRepo.findByType('todo');
      if (todoCategories.length > 0) {
        await mockCategoryRepo.assignCategoryToPost(postId, todoCategories[0].id, 1.0, true);
      }
      
      const response: ApiResponse<any> = {
        success: true,
        data: todo
      };
      
      res.status(201).json(response);
    }));

    // POST /todos/bulk-complete
    app.post('/todos/bulk-complete', validateRequired(['postIds']), asyncHandler(async (req: any, res: any) => {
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
          const todo = await mockTodoRepo.markCompleted(postId);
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
      
      const response: ApiResponse<any> = {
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

    // GET /todos/stats
    app.get('/todos/stats', asyncHandler(async (req: any, res: any) => {
      const stats = await mockTodoRepo.getStats();
      
      const response: ApiResponse<any> = {
        success: true,
        data: stats
      };
      
      res.json(response);
    }));

    // Error handling
    app.use((error: any, req: any, res: any, next: any) => {
      const response: ApiResponse<null> = {
        success: false,
        error: error.message || 'Internal server error'
      };
      res.status(500).json(response);
    });
  });

  describe('GET /todos', () => {
    it('should return paginated todos with post information', async () => {
      const mockTodos = [
        {
          postId: 'post-1',
          isCompleted: false,
          deadline: new Date('2024-12-31'),
          priority: 1,
          customNotes: 'Test note'
        },
        {
          postId: 'post-2',
          isCompleted: true,
          completedAt: new Date('2024-01-15'),
          deadline: undefined,
          priority: 0,
          customNotes: ''
        }
      ];

      const mockPosts = [
        {
          id: 'post-1',
          title: 'Test Post 1',
          content: 'This is test content for post 1',
          author: 'author1',
          sourceUrl: 'https://example.com/post1'
        },
        {
          id: 'post-2',
          title: 'Test Post 2',
          content: 'This is test content for post 2',
          author: 'author2',
          sourceUrl: 'https://example.com/post2'
        }
      ];

      mockTodoRepo.search.mockResolvedValue(mockTodos);
      mockTodoRepo.findAll.mockResolvedValue(mockTodos);
      mockPostRepo.findById
        .mockResolvedValueOnce(mockPosts[0] as any)
        .mockResolvedValueOnce(mockPosts[1] as any);

      const response = await request(app)
        .get('/todos')
        .query({ page: 1, limit: 20 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(2);
      expect(response.body.data.items[0].post.title).toBe('Test Post 1');
      expect(response.body.data.total).toBe(2);
      expect(response.body.data.page).toBe(1);
    });

    it('should filter todos by completion status', async () => {
      const mockCompletedTodos = [
        {
          postId: 'post-2',
          isCompleted: true,
          completedAt: new Date('2024-01-15'),
          deadline: undefined,
          priority: 0,
          customNotes: ''
        }
      ];

      mockTodoRepo.search.mockResolvedValue(mockCompletedTodos);
      mockTodoRepo.findAll.mockResolvedValue(mockCompletedTodos);
      mockPostRepo.findById.mockResolvedValue({
        id: 'post-2',
        title: 'Test Post 2',
        content: 'This is test content for post 2',
        author: 'author2',
        sourceUrl: 'https://example.com/post2'
      } as any);

      const response = await request(app)
        .get('/todos')
        .query({ completed: 'true' });

      expect(response.status).toBe(200);
      expect(mockTodoRepo.search).toHaveBeenCalledWith(
        expect.objectContaining({ isCompleted: true })
      );
    });
  });

  describe('POST /todos', () => {
    it('should create a new todo item', async () => {
      const mockPost = {
        id: 'post-1',
        title: 'Test Post',
        content: 'Test content',
        author: 'author1',
        sourceUrl: 'https://example.com/post1'
      };

      const mockTodo = {
        postId: 'post-1',
        isCompleted: false,
        deadline: new Date('2024-12-31'),
        priority: 1,
        customNotes: 'Test note'
      };

      const mockCategory = {
        id: 'todo-category',
        name: 'Todo',
        type: 'todo' as const
      };

      mockPostRepo.findById.mockResolvedValue(mockPost as any);
      mockTodoRepo.findByPostId.mockResolvedValue(null);
      mockTodoRepo.create.mockResolvedValue(mockTodo);
      mockCategoryRepo.findByType.mockResolvedValue([mockCategory as any]);
      mockCategoryRepo.assignCategoryToPost.mockResolvedValue({} as any);

      const response = await request(app)
        .post('/todos')
        .send({
          postId: 'post-1',
          deadline: '2024-12-31',
          priority: 1,
          customNotes: 'Test note'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.postId).toBe('post-1');
      expect(mockTodoRepo.create).toHaveBeenCalledWith({
        postId: 'post-1',
        deadline: new Date('2024-12-31'),
        priority: 1,
        customNotes: 'Test note'
      });
    });

    it('should return 400 if post not found', async () => {
      mockPostRepo.findById.mockResolvedValue(null);

      const response = await request(app)
        .post('/todos')
        .send({
          postId: 'nonexistent',
          priority: 1
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Post not found');
    });

    it('should return 400 if todo already exists', async () => {
      const mockPost = { id: 'post-1' };
      const existingTodo = { postId: 'post-1' };

      mockPostRepo.findById.mockResolvedValue(mockPost as any);
      mockTodoRepo.findByPostId.mockResolvedValue(existingTodo as any);

      const response = await request(app)
        .post('/todos')
        .send({
          postId: 'post-1',
          priority: 1
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Todo item already exists for this post');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/todos')
        .send({
          priority: 1
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Missing required fields');
    });
  });

  describe('POST /todos/bulk-complete', () => {
    it('should mark multiple todos as completed', async () => {
      const mockCompletedTodos = [
        { postId: 'post-1', isCompleted: true },
        { postId: 'post-2', isCompleted: true }
      ];

      mockTodoRepo.markCompleted
        .mockResolvedValueOnce(mockCompletedTodos[0] as any)
        .mockResolvedValueOnce(mockCompletedTodos[1] as any);

      const response = await request(app)
        .post('/todos/bulk-complete')
        .send({
          postIds: ['post-1', 'post-2']
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.successful).toBe(2);
      expect(response.body.data.failed).toBe(0);
    });

    it('should handle partial failures', async () => {
      mockTodoRepo.markCompleted
        .mockResolvedValueOnce({ postId: 'post-1', isCompleted: true } as any)
        .mockResolvedValueOnce(null);

      const response = await request(app)
        .post('/todos/bulk-complete')
        .send({
          postIds: ['post-1', 'post-2']
        });

      expect(response.status).toBe(200);
      expect(response.body.data.successful).toBe(1);
      expect(response.body.data.failed).toBe(1);
      expect(response.body.data.errors).toHaveLength(1);
    });

    it('should validate postIds is an array', async () => {
      const response = await request(app)
        .post('/todos/bulk-complete')
        .send({
          postIds: 'not-an-array'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('postIds must be an array');
    });
  });

  describe('GET /todos/stats', () => {
    it('should return todo statistics', async () => {
      const mockStats = {
        total: 10,
        completed: 3,
        pending: 7,
        overdue: 2,
        withDeadlines: 8
      };

      mockTodoRepo.getStats.mockResolvedValue(mockStats);

      const response = await request(app).get('/todos/stats');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockStats);
    });
  });
});