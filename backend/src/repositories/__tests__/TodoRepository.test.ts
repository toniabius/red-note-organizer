import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { TodoRepository, TodoItem } from '../TodoRepository';
import { PostRepository } from '../PostRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';

describe('TodoRepository', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let todoRepository: TodoRepository;
  let postRepository: PostRepository;

  beforeAll(async () => {
    // Use in-memory database for testing
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    todoRepository = new TodoRepository(db);
    postRepository = new PostRepository(db);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up todo_items and posts tables before each test
    await db.exec('DELETE FROM todo_items');
    await db.exec('DELETE FROM posts');
  });

  const createSamplePost = (id: string) => ({
    id,
    title: `Test Post ${id}`,
    content: 'Test content',
    author: 'testuser',
    publishDate: new Date('2024-01-01'),
    saveDate: new Date('2024-01-02'),
    sourceUrl: `https://example.com/post/${id}`,
    images: undefined,
    tags: undefined
  });

  const createSampleTodo = (): Omit<TodoItem, 'isCompleted'> => ({
    postId: 'test-post-1',
    deadline: new Date('2024-12-31'),
    priority: 1,
    customNotes: 'Test todo item'
  });

  describe('create', () => {
    it('should create a new todo item', async () => {
      // Create the post first
      await postRepository.create(createSamplePost('test-post-1'));
      
      const todoData = createSampleTodo();
      const createdTodo = await todoRepository.create(todoData);

      expect(createdTodo.postId).toBe(todoData.postId);
      expect(createdTodo.deadline).toEqual(todoData.deadline);
      expect(createdTodo.priority).toBe(todoData.priority);
      expect(createdTodo.customNotes).toBe(todoData.customNotes);
      expect(createdTodo.isCompleted).toBe(false);
      expect(createdTodo.completedAt).toBeUndefined();
    });

    it('should create todo without deadline', async () => {
      // Create the post first
      await postRepository.create(createSamplePost('test-post-2'));
      
      const todoData = {
        ...createSampleTodo(),
        postId: 'test-post-2',
        deadline: undefined
      };
      
      const createdTodo = await todoRepository.create(todoData);
      expect(createdTodo.deadline).toBeUndefined();
    });
  });

  describe('findByPostId', () => {
    it('should find an existing todo item', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);

      const foundTodo = await todoRepository.findByPostId(todoData.postId);
      expect(foundTodo).not.toBeNull();
      expect(foundTodo!.postId).toBe(todoData.postId);
      expect(foundTodo!.priority).toBe(todoData.priority);
    });

    it('should return null for non-existent todo', async () => {
      const foundTodo = await todoRepository.findByPostId('non-existent');
      expect(foundTodo).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all todos ordered by priority and deadline', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      
      const todo1 = { ...createSampleTodo(), postId: 'post-1', priority: 2, deadline: new Date('2024-12-31') };
      const todo2 = { ...createSampleTodo(), postId: 'post-2', priority: 1, deadline: new Date('2024-11-30') };
      
      await todoRepository.create(todo1);
      await todoRepository.create(todo2);

      const allTodos = await todoRepository.findAll();
      expect(allTodos).toHaveLength(2);
      expect(allTodos[0].postId).toBe('post-1'); // Higher priority first
      expect(allTodos[1].postId).toBe('post-2');
    });

    it('should return empty array when no todos exist', async () => {
      const allTodos = await todoRepository.findAll();
      expect(allTodos).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('should update an existing todo', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);

      const updates = { priority: 3, customNotes: 'Updated notes' };
      const updatedTodo = await todoRepository.update(todoData.postId, updates);

      expect(updatedTodo).not.toBeNull();
      expect(updatedTodo!.priority).toBe(updates.priority);
      expect(updatedTodo!.customNotes).toBe(updates.customNotes);
      expect(updatedTodo!.deadline).toEqual(todoData.deadline); // Unchanged
    });

    it('should return null for non-existent todo', async () => {
      const updatedTodo = await todoRepository.update('non-existent', { priority: 2 });
      expect(updatedTodo).toBeNull();
    });
  });

  describe('markCompleted', () => {
    it('should mark todo as completed', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);

      const completedTodo = await todoRepository.markCompleted(todoData.postId);
      expect(completedTodo).not.toBeNull();
      expect(completedTodo!.isCompleted).toBe(true);
      expect(completedTodo!.completedAt).toBeInstanceOf(Date);
    });
  });

  describe('markIncomplete', () => {
    it('should mark todo as incomplete', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);
      await todoRepository.markCompleted(todoData.postId);

      const incompleteTodo = await todoRepository.markIncomplete(todoData.postId);
      expect(incompleteTodo).not.toBeNull();
      expect(incompleteTodo!.isCompleted).toBe(false);
      expect(incompleteTodo!.completedAt).toBeUndefined();
    });
  });

  describe('delete', () => {
    it('should delete an existing todo', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);

      const deleted = await todoRepository.delete(todoData.postId);
      expect(deleted).toBe(true);

      const foundTodo = await todoRepository.findByPostId(todoData.postId);
      expect(foundTodo).toBeNull();
    });

    it('should return false for non-existent todo', async () => {
      const deleted = await todoRepository.delete('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      // Create posts first
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      await postRepository.create(createSamplePost('post-3'));
      
      const todos = [
        { ...createSampleTodo(), postId: 'post-1', priority: 1, deadline: new Date('2024-11-30') },
        { ...createSampleTodo(), postId: 'post-2', priority: 2, deadline: new Date('2024-12-31') },
        { ...createSampleTodo(), postId: 'post-3', priority: 1, deadline: undefined }
      ];

      for (const todo of todos) {
        await todoRepository.create(todo);
      }
      
      // Mark one as completed
      await todoRepository.markCompleted('post-1');
    });

    it('should search by completion status', async () => {
      const completed = await todoRepository.search({ isCompleted: true });
      const pending = await todoRepository.search({ isCompleted: false });

      expect(completed).toHaveLength(1);
      expect(completed[0].postId).toBe('post-1');
      expect(pending).toHaveLength(2);
    });

    it('should search by deadline existence', async () => {
      const withDeadlines = await todoRepository.search({ hasDeadline: true });
      const withoutDeadlines = await todoRepository.search({ hasDeadline: false });

      expect(withDeadlines).toHaveLength(2);
      expect(withoutDeadlines).toHaveLength(1);
      expect(withoutDeadlines[0].postId).toBe('post-3');
    });

    it('should search by priority', async () => {
      const highPriority = await todoRepository.search({ priority: 2 });
      expect(highPriority).toHaveLength(1);
      expect(highPriority[0].postId).toBe('post-2');
    });

    it('should limit results', async () => {
      const results = await todoRepository.search({ limit: 2 });
      expect(results).toHaveLength(2);
    });
  });

  describe('getOverdue', () => {
    it('should return overdue todos', async () => {
      await postRepository.create(createSamplePost('overdue'));
      await postRepository.create(createSamplePost('future'));
      
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);

      const overdueTodo = { ...createSampleTodo(), postId: 'overdue', deadline: pastDate };
      const futureTodo = { ...createSampleTodo(), postId: 'future', deadline: futureDate };
      
      await todoRepository.create(overdueTodo);
      await todoRepository.create(futureTodo);

      const overdue = await todoRepository.getOverdue();
      expect(overdue).toHaveLength(1);
      expect(overdue[0].postId).toBe('overdue');
    });
  });

  describe('getUpcoming', () => {
    it('should return todos with upcoming deadlines', async () => {
      await postRepository.create(createSamplePost('upcoming'));
      await postRepository.create(createSamplePost('distant'));
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 8);

      const upcomingTodo = { ...createSampleTodo(), postId: 'upcoming', deadline: tomorrow };
      const distantTodo = { ...createSampleTodo(), postId: 'distant', deadline: nextWeek };
      
      await todoRepository.create(upcomingTodo);
      await todoRepository.create(distantTodo);

      const upcoming = await todoRepository.getUpcoming(7);
      expect(upcoming).toHaveLength(1);
      expect(upcoming[0].postId).toBe('upcoming');
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      await postRepository.create(createSamplePost('post-3'));
      
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);

      const todos = [
        { ...createSampleTodo(), postId: 'post-1', deadline: pastDate },
        { ...createSampleTodo(), postId: 'post-2', deadline: futureDate },
        { ...createSampleTodo(), postId: 'post-3', deadline: undefined }
      ];

      for (const todo of todos) {
        await todoRepository.create(todo);
      }
      
      await todoRepository.markCompleted('post-1');

      const stats = await todoRepository.getStats();
      expect(stats.total).toBe(3);
      expect(stats.completed).toBe(1);
      expect(stats.pending).toBe(2);
      expect(stats.overdue).toBe(0); // Completed todo is not overdue
      expect(stats.withDeadlines).toBe(2);
    });
  });

  describe('exists', () => {
    it('should return true for existing todo', async () => {
      await postRepository.create(createSamplePost('test-post-1'));
      const todoData = createSampleTodo();
      await todoRepository.create(todoData);

      const exists = await todoRepository.exists(todoData.postId);
      expect(exists).toBe(true);
    });

    it('should return false for non-existent todo', async () => {
      const exists = await todoRepository.exists('non-existent');
      expect(exists).toBe(false);
    });
  });
});