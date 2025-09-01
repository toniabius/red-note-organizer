import request from 'supertest';
import express from 'express';
import { errorHandler } from '../../middleware/errorHandler';

// Mock the database and repositories before importing the router
jest.mock('../../database', () => ({
  getDatabase: jest.fn().mockResolvedValue({})
}));

jest.mock('../../repositories/TodoRepository');
jest.mock('../../repositories/PostRepository');
jest.mock('../../repositories/CategoryRepository');

// Import after mocking
import { todosRouter } from '../todos';
import { TodoRepository } from '../../repositories/TodoRepository';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';

const MockTodoRepository = TodoRepository as jest.MockedClass<typeof TodoRepository>;
const MockPostRepository = PostRepository as jest.MockedClass<typeof PostRepository>;
const MockCategoryRepository = CategoryRepository as jest.MockedClass<typeof CategoryRepository>;

describe('Todos API Routes', () => {
  let app: express.Application;
  let mockTodoRepo: jest.Mocked<TodoRepository>;
  let mockPostRepo: jest.Mocked<PostRepository>;
  let mockCategoryRepo: jest.Mocked<CategoryRepository>;

  beforeEach(() => {
    // Setup mocked repositories
    mockTodoRepo = {
      search: jest.fn(),
      findAll: jest.fn(),
      findByPostId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      markCompleted: jest.fn(),
      markIncomplete: jest.fn(),
      getCompleted: jest.fn(),
      getPending: jest.fn(),
      getOverdue: jest.fn(),
      getUpcoming: jest.fn(),
      getStats: jest.fn(),
      getByPriority: jest.fn(),
      exists: jest.fn(),
    } as unknown as jest.Mocked<TodoRepository>;

    mockPostRepo = {
      findById: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      search: jest.fn(),
      findByDateRange: jest.fn(),
      findByAuthor: jest.fn(),
      exists: jest.fn(),
    } as unknown as jest.Mocked<PostRepository>;

    mockCategoryRepo = {
      findByType: jest.fn(),
      assignCategoryToPost: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      findBySubcategory: jest.fn(),
      existsByName: jest.fn(),
      removeCategoryFromPost: jest.fn(),
      getCategoriesForPost: jest.fn(),
      getPostsInCategory: jest.fn(),
      getUsageStats: jest.fn(),
      delete: jest.fn(),
      getCategoryStats: jest.fn(),
      removeUnusedCategories: jest.fn(),
    } as unknown as jest.Mocked<CategoryRepository>;

    // Make the mocked constructors return our mocked instances
    MockTodoRepository.mockImplementation(() => mockTodoRepo);
    MockPostRepository.mockImplementation(() => mockPostRepo);
    MockCategoryRepository.mockImplementation(() => mockCategoryRepo);

    // Setup express app
    app = express();
    app.use(express.json());
    app.use('/todos', todosRouter);
    app.use(errorHandler);

    // Reset all mocks
    jest.clearAllMocks();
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

  describe('GET /todos/:postId', () => {
    it('should return todo with post information', async () => {
      const mockTodo = {
        postId: 'post-1',
        isCompleted: false,
        deadline: new Date('2024-12-31'),
        priority: 1,
        customNotes: 'Test note'
      };

      const mockPost = {
        id: 'post-1',
        title: 'Test Post 1',
        content: 'This is test content',
        author: 'author1',
        sourceUrl: 'https://example.com/post1'
      };

      mockTodoRepo.findByPostId.mockResolvedValue(mockTodo);
      mockPostRepo.findById.mockResolvedValue(mockPost as any);

      const response = await request(app).get('/todos/post-1');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.postId).toBe('post-1');
      expect(response.body.data.post.title).toBe('Test Post 1');
    });

    it('should return 404 if todo not found', async () => {
      mockTodoRepo.findByPostId.mockResolvedValue(null);

      const response = await request(app).get('/todos/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Todo item not found');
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

  describe('PUT /todos/:postId', () => {
    it('should update todo item', async () => {
      const updatedTodo = {
        postId: 'post-1',
        isCompleted: true,
        completedAt: new Date(),
        deadline: new Date('2024-12-31'),
        priority: 2,
        customNotes: 'Updated note'
      };

      mockTodoRepo.update.mockResolvedValue(updatedTodo);

      const response = await request(app)
        .put('/todos/post-1')
        .send({
          isCompleted: true,
          priority: 2,
          customNotes: 'Updated note'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isCompleted).toBe(true);
      expect(response.body.data.priority).toBe(2);
    });

    it('should return 404 if todo not found', async () => {
      mockTodoRepo.update.mockResolvedValue(null);

      const response = await request(app)
        .put('/todos/nonexistent')
        .send({
          priority: 2
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Todo item not found');
    });

    it('should clamp priority values', async () => {
      const updatedTodo = {
        postId: 'post-1',
        isCompleted: false,
        priority: 10,
        customNotes: ''
      };

      mockTodoRepo.update.mockResolvedValue(updatedTodo);

      const response = await request(app)
        .put('/todos/post-1')
        .send({
          priority: 15 // Should be clamped to 10
        });

      expect(mockTodoRepo.update).toHaveBeenCalledWith('post-1', 
        expect.objectContaining({ priority: 10 })
      );
    });
  });

  describe('POST /todos/:postId/complete', () => {
    it('should mark todo as completed', async () => {
      const completedTodo = {
        postId: 'post-1',
        isCompleted: true,
        completedAt: new Date(),
        priority: 1,
        customNotes: ''
      };

      mockTodoRepo.markCompleted.mockResolvedValue(completedTodo);

      const response = await request(app).post('/todos/post-1/complete');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isCompleted).toBe(true);
      expect(mockTodoRepo.markCompleted).toHaveBeenCalledWith('post-1');
    });

    it('should return 404 if todo not found', async () => {
      mockTodoRepo.markCompleted.mockResolvedValue(null);

      const response = await request(app).post('/todos/nonexistent/complete');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Todo item not found');
    });
  });

  describe('POST /todos/:postId/incomplete', () => {
    it('should mark todo as incomplete', async () => {
      const incompleteTodo = {
        postId: 'post-1',
        isCompleted: false,
        completedAt: undefined,
        priority: 1,
        customNotes: ''
      };

      mockTodoRepo.markIncomplete.mockResolvedValue(incompleteTodo);

      const response = await request(app).post('/todos/post-1/incomplete');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isCompleted).toBe(false);
      expect(mockTodoRepo.markIncomplete).toHaveBeenCalledWith('post-1');
    });
  });

  describe('DELETE /todos/:postId', () => {
    it('should delete todo item', async () => {
      mockTodoRepo.delete.mockResolvedValue(true);

      const response = await request(app).delete('/todos/post-1');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deleted).toBe(true);
      expect(mockTodoRepo.delete).toHaveBeenCalledWith('post-1');
    });

    it('should return 404 if todo not found', async () => {
      mockTodoRepo.delete.mockResolvedValue(false);

      const response = await request(app).delete('/todos/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Todo item not found');
    });
  });

  describe('GET /todos/completed', () => {
    it('should return completed todos', async () => {
      const mockCompletedTodos = [
        {
          postId: 'post-1',
          isCompleted: true,
          completedAt: new Date(),
          priority: 1,
          customNotes: ''
        }
      ];

      mockTodoRepo.search.mockResolvedValue(mockCompletedTodos);
      mockTodoRepo.getCompleted.mockResolvedValue(mockCompletedTodos);
      mockPostRepo.findById.mockResolvedValue({
        id: 'post-1',
        title: 'Test Post',
        author: 'author1',
        sourceUrl: 'https://example.com/post1'
      } as any);

      const response = await request(app).get('/todos/completed');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockTodoRepo.search).toHaveBeenCalledWith(
        expect.objectContaining({ isCompleted: true })
      );
    });
  });

  describe('GET /todos/overdue', () => {
    it('should return overdue todos', async () => {
      const mockOverdueTodos = [
        {
          postId: 'post-1',
          isCompleted: false,
          deadline: new Date('2023-01-01'),
          priority: 1,
          customNotes: ''
        }
      ];

      mockTodoRepo.search.mockResolvedValue(mockOverdueTodos);
      mockTodoRepo.getOverdue.mockResolvedValue(mockOverdueTodos);
      mockPostRepo.findById.mockResolvedValue({
        id: 'post-1',
        title: 'Overdue Post',
        author: 'author1',
        sourceUrl: 'https://example.com/post1'
      } as any);

      const response = await request(app).get('/todos/overdue');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockTodoRepo.search).toHaveBeenCalledWith(
        expect.objectContaining({ overdue: true })
      );
    });
  });

  describe('GET /todos/upcoming', () => {
    it('should return upcoming todos with default 7 days', async () => {
      const mockUpcomingTodos = [
        {
          postId: 'post-1',
          isCompleted: false,
          deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
          priority: 1,
          customNotes: ''
        }
      ];

      mockTodoRepo.getUpcoming.mockResolvedValue(mockUpcomingTodos);
      mockPostRepo.findById.mockResolvedValue({
        id: 'post-1',
        title: 'Upcoming Post',
        author: 'author1',
        sourceUrl: 'https://example.com/post1'
      } as any);

      const response = await request(app).get('/todos/upcoming');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockTodoRepo.getUpcoming).toHaveBeenCalledWith(7);
    });

    it('should accept custom days parameter', async () => {
      mockTodoRepo.getUpcoming.mockResolvedValue([]);

      const response = await request(app)
        .get('/todos/upcoming')
        .query({ days: 14 });

      expect(mockTodoRepo.getUpcoming).toHaveBeenCalledWith(14);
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

  describe('POST /todos/bulk-update-priority', () => {
    it('should update priority for multiple todos', async () => {
      const mockUpdatedTodos = [
        { postId: 'post-1', priority: 5 },
        { postId: 'post-2', priority: 5 }
      ];

      mockTodoRepo.update
        .mockResolvedValueOnce(mockUpdatedTodos[0] as any)
        .mockResolvedValueOnce(mockUpdatedTodos[1] as any);

      const response = await request(app)
        .post('/todos/bulk-update-priority')
        .send({
          postIds: ['post-1', 'post-2'],
          priority: 5
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.successful).toBe(2);
      expect(response.body.data.failed).toBe(0);
    });

    it('should validate priority range', async () => {
      const response = await request(app)
        .post('/todos/bulk-update-priority')
        .send({
          postIds: ['post-1'],
          priority: 15
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Priority must be a number between 0 and 10');
    });
  });
});