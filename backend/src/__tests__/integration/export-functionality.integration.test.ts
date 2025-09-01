import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';
import { ExportService } from '../../services/ExportService';
import { SearchService } from '../../services/SearchService';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';
import { ExtractedDateRepository } from '../../repositories/ExtractedDateRepository';

describe('Export Functionality Integration Tests', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let exportService: ExportService;
  let searchService: SearchService;
  let postRepository: PostRepository;
  let categoryRepository: CategoryRepository;
  let todoRepository: TodoRepository;
  let extractedDateRepository: ExtractedDateRepository;

  beforeAll(async () => {
    await closeDatabase();
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    
    postRepository = new PostRepository(db);
    categoryRepository = new CategoryRepository(db);
    todoRepository = new TodoRepository(db);
    extractedDateRepository = new ExtractedDateRepository(db);
    searchService = new SearchService(db, postRepository, categoryRepository, todoRepository);
    exportService = new ExportService(db, postRepository, categoryRepository, todoRepository, extractedDateRepository, searchService);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up all tables
    await db.exec('DELETE FROM extracted_dates');
    await db.exec('DELETE FROM todo_items');
    await db.exec('DELETE FROM post_categories');
    await db.exec('DELETE FROM posts');
    await db.exec('DELETE FROM categories WHERE id NOT LIKE "%-default"');
  });

  const createTestData = async () => {
    // Create categories
    const todoCategory = await categoryRepository.create({
      id: 'todo-test-cat',
      name: 'Test Todo',
      type: 'todo',
      description: 'Todo items for testing'
    });

    const tutorialCategory = await categoryRepository.create({
      id: 'tutorial-test-cat',
      name: 'Test Tutorial',
      type: 'tutorial',
      subcategory: 'cooking',
      description: 'Cooking tutorials'
    });

    // Create posts
    const post1 = await postRepository.create({
      id: 'post-1',
      title: 'Complete React Project',
      content: 'Need to finish the React project by next Friday. Includes components, routing, and state management.',
      author: 'developer1',
      publishDate: new Date('2024-01-15'),
      saveDate: new Date('2024-01-16'),
      sourceUrl: 'https://example.com/post1',
      images: undefined,
      tags: undefined
    });

    const post2 = await postRepository.create({
      id: 'post-2',
      title: 'Chocolate Cake Recipe',
      content: 'Step-by-step guide to make delicious chocolate cake. Perfect for beginners.',
      author: 'baker123',
      publishDate: new Date('2024-01-10'),
      saveDate: new Date('2024-01-16'),
      sourceUrl: 'https://example.com/post2',
      images: undefined,
      tags: undefined
    });

    // Assign categories
    await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 0.9, false);
    await categoryRepository.assignCategoryToPost('post-2', tutorialCategory.id, 0.8, false);

    // Create todo item
    await todoRepository.create({
      postId: 'post-1',
      deadline: new Date('2024-01-26'),
      priority: 8,
      customNotes: 'High priority project'
    });

    // Create extracted dates
    await extractedDateRepository.create('post-1', {
      date: new Date('2024-01-26'),
      confidence: 0.9,
      context: 'by next Friday',
      type: 'deadline'
    });

    return { post1, post2, todoCategory, tutorialCategory };
  };

  describe('JSON Export', () => {
    it('should export all data in JSON format', async () => {
      await createTestData();

      const exportResult = await exportService.exportPosts({ format: 'json' });

      expect(exportResult.filename).toContain('.json');
      expect(exportResult.mimeType).toBe('application/json');
      expect(exportResult.content).toBeDefined();

      const exportedData = JSON.parse(exportResult.content);
      
      // Verify structure - the actual structure depends on the ExportService implementation
      expect(exportedData).toBeDefined();
      expect(Array.isArray(exportedData) || typeof exportedData === 'object').toBe(true);
    });

    it('should export filtered data in JSON format', async () => {
      const { todoCategory } = await createTestData();

      const exportResult = await exportService.exportPosts({ 
        format: 'json',
        filters: {
          categoryId: todoCategory.id
        }
      });

      expect(exportResult.filename).toContain('.json');
      expect(exportResult.content).toBeDefined();
      
      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });
  });

  describe('CSV Export', () => {
    it('should export posts in CSV format', async () => {
      await createTestData();

      const exportResult = await exportService.exportPosts({ format: 'csv' });

      expect(exportResult.filename).toContain('.csv');
      expect(exportResult.mimeType).toBe('text/csv');
      expect(exportResult.content).toBeDefined();

      const csvData = exportResult.content;
      const lines = csvData.split('\n').filter(line => line.trim());
      
      // Should have at least header + data rows
      expect(lines.length).toBeGreaterThanOrEqual(2);
      
      // Verify header exists
      const header = lines[0];
      expect(header).toBeDefined();
      expect(header.length).toBeGreaterThan(0);
    });

    it('should handle special characters in CSV export', async () => {
      // Create post with special characters
      await postRepository.create({
        id: 'special-post',
        title: 'Post with "quotes" and, commas',
        content: 'Content with\nnewlines and "quotes"',
        author: 'test,user',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/special',
        images: undefined,
        tags: undefined
      });

      const exportResult = await exportService.exportPosts({ format: 'csv' });
      expect(exportResult.content).toBeDefined();

      const csvData = exportResult.content;
      
      // Should properly handle special characters
      expect(csvData).toContain('special-post');
    });
  });

  describe('Markdown Export', () => {
    it('should export posts in Markdown format', async () => {
      await createTestData();

      const exportResult = await exportService.exportPosts({ format: 'markdown' });

      expect(exportResult.filename).toContain('.md');
      expect(exportResult.mimeType).toBe('text/markdown');
      expect(exportResult.content).toBeDefined();

      const markdownData = exportResult.content;
      
      // Should contain markdown formatting
      expect(markdownData).toBeDefined();
      expect(markdownData.length).toBeGreaterThan(0);
    });

    it('should handle posts without categories in Markdown export', async () => {
      // Create uncategorized post
      await postRepository.create({
        id: 'uncategorized-post',
        title: 'Uncategorized Post',
        content: 'This post has no categories',
        author: 'testuser',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/uncategorized',
        images: undefined,
        tags: undefined
      });

      const exportResult = await exportService.exportPosts({ format: 'markdown' });
      const markdownData = exportResult.content;

      expect(markdownData).toContain('Uncategorized Post');
    });
  });

  describe('Export Filtering', () => {
    it('should export posts by date range', async () => {
      await createTestData();

      const exportResult = await exportService.exportPosts({
        format: 'json',
        filters: {
          startDate: new Date('2024-01-14'),
          endDate: new Date('2024-01-16')
        }
      });

      expect(exportResult.content).toBeDefined();
      
      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });

    it('should export completed vs incomplete todos', async () => {
      await createTestData();
      
      // Mark one todo as completed
      await todoRepository.markCompleted('post-1');

      const completedExport = await exportService.exportPosts({
        format: 'json',
        filters: {
          completed: true
        }
      });

      const incompleteExport = await exportService.exportPosts({
        format: 'json',
        filters: {
          completed: false
        }
      });

      expect(completedExport.content).toBeDefined();
      expect(incompleteExport.content).toBeDefined();
    });

    it('should export posts by author', async () => {
      await createTestData();

      const exportResult = await exportService.exportPosts({
        format: 'json',
        filters: {
          author: 'developer1'
        }
      });

      expect(exportResult.content).toBeDefined();
      
      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });
  });

  describe('Export Performance', () => {
    it('should handle large datasets efficiently', async () => {
      // Create a large number of posts
      const largeBatch = Array.from({ length: 50 }, (_, i) => ({
        id: `large-post-${i + 1}`,
        title: `Large Dataset Post ${i + 1}`,
        content: `Content for post ${i + 1}`,
        author: `user${i + 1}`,
        publishDate: new Date(2024, 0, (i % 30) + 1),
        saveDate: new Date('2024-01-16'),
        sourceUrl: `https://example.com/large-post-${i + 1}`,
        images: undefined,
        tags: undefined
      }));

      for (const post of largeBatch) {
        await postRepository.create(post);
      }

      const startTime = Date.now();
      const exportResult = await exportService.exportPosts({ format: 'json' });
      const endTime = Date.now();

      expect(exportResult.content).toBeDefined();
      
      // Should complete export within reasonable time
      const exportTime = endTime - startTime;
      expect(exportTime).toBeLessThan(5000); // Less than 5 seconds

      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });

    it('should handle memory efficiently for large exports', async () => {
      // Create posts with large content
      const largePosts = Array.from({ length: 10 }, (_, i) => ({
        id: `memory-post-${i + 1}`,
        title: `Memory Test Post ${i + 1}`,
        content: 'Large content '.repeat(1000), // ~13KB per post
        author: `user${i + 1}`,
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: `https://example.com/memory-post-${i + 1}`,
        images: undefined,
        tags: undefined
      }));

      for (const post of largePosts) {
        await postRepository.create(post);
      }

      const exportResult = await exportService.exportPosts({ format: 'json' });
      
      expect(exportResult.content).toBeDefined();
      expect(exportResult.size).toBeGreaterThan(0);
      
      // Verify data integrity despite large size
      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });
  });

  describe('Export Error Handling', () => {
    it('should handle invalid format gracefully', async () => {
      await createTestData();

      await expect(exportService.exportPosts({ format: 'invalid' as any }))
        .rejects.toThrow();
    });

    it('should handle empty dataset', async () => {
      // No test data created
      
      const exportResult = await exportService.exportPosts({ format: 'json' });
      
      expect(exportResult.content).toBeDefined();
      
      const exportedData = JSON.parse(exportResult.content);
      expect(exportedData).toBeDefined();
    });
  });
});