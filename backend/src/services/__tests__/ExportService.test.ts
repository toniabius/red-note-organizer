import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { ExportService, ExportOptions } from '../ExportService';
import { SearchService } from '../SearchService';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';
import { ExtractedDateRepository } from '../../repositories/ExtractedDateRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';

describe('ExportService', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let exportService: ExportService;
  let searchService: SearchService;
  let postRepository: PostRepository;
  let categoryRepository: CategoryRepository;
  let todoRepository: TodoRepository;
  let extractedDateRepository: ExtractedDateRepository;

  beforeAll(async () => {
    // Use in-memory database for testing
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
    // Clean up tables before each test
    await db.exec('DELETE FROM extracted_dates');
    await db.exec('DELETE FROM post_categories');
    await db.exec('DELETE FROM todo_items');
    await db.exec('DELETE FROM posts');
    await db.exec('DELETE FROM categories');

    // Create test data
    await setupTestData();
  });

  async function setupTestData() {
    // Create test categories
    const categories = [
      {
        id: 'cat-1',
        name: 'Health Tips',
        type: 'info' as const,
        description: 'Health information'
      },
      {
        id: 'cat-2',
        name: 'Todo Items',
        type: 'todo' as const,
        description: 'Task management'
      }
    ];

    for (const category of categories) {
      await categoryRepository.create(category);
    }

    // Create test posts
    const posts = [
      {
        id: 'post-1',
        title: 'Morning Exercise Routine',
        content: 'A comprehensive guide to starting your day with exercise.',
        author: 'FitnessGuru',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://rednote.com/post-1',
        tags: ['fitness', 'health', 'morning']
      },
      {
        id: 'post-2',
        title: 'Grocery Shopping List',
        content: 'Remember to buy vegetables and fruits this weekend.',
        author: 'OrganizedLife',
        publishDate: new Date('2024-01-20'),
        saveDate: new Date('2024-01-21'),
        sourceUrl: 'https://rednote.com/post-2',
        tags: ['shopping', 'groceries']
      }
    ];

    for (const post of posts) {
      await postRepository.create(post);
    }

    // Assign categories
    await categoryRepository.assignCategoryToPost('post-1', 'cat-1');
    await categoryRepository.assignCategoryToPost('post-2', 'cat-2');

    // Create todo item
    await todoRepository.create({
      postId: 'post-2',
      deadline: new Date('2024-02-01'),
      priority: 1,
      customNotes: 'Don\'t forget organic vegetables'
    });

    // Create extracted dates
    await extractedDateRepository.create('post-2', {
      date: new Date('2024-02-01'),
      confidence: 0.9,
      context: 'this weekend',
      type: 'deadline'
    });
  }

  describe('exportPosts', () => {
    it('should export posts as JSON', async () => {
      const options: ExportOptions = {
        format: 'json',
        includeMetadata: true,
        includeCategories: true,
        includeTodos: true,
        includeExtractedDates: true
      };

      const result = await exportService.exportPosts(options);

      expect(result.filename).toMatch(/red-note-export-.*\.json/);
      expect(result.mimeType).toBe('application/json');
      expect(result.size).toBeGreaterThan(0);

      const exportData = JSON.parse(result.content);
      expect(exportData.metadata).toBeDefined();
      expect(exportData.metadata.format).toBe('json');
      expect(exportData.metadata.totalPosts).toBe(2);
      expect(exportData.posts).toHaveLength(2);

      // Check that categories are included
      expect(exportData.posts[0].categories).toBeDefined();
      expect(exportData.posts[1].categories).toBeDefined();

      // Check that todo data is included
      const todoPost = exportData.posts.find((p: any) => p.id === 'post-2');
      expect(todoPost.todo).toBeDefined();
      expect(todoPost.todo.isCompleted).toBe(false);

      // Check that extracted dates are included
      expect(todoPost.extractedDates).toBeDefined();
      expect(todoPost.extractedDates).toHaveLength(1);
    });

    it('should export posts as CSV', async () => {
      const options: ExportOptions = {
        format: 'csv',
        includeMetadata: true,
        includeCategories: true,
        includeTodos: true
      };

      const result = await exportService.exportPosts(options);

      expect(result.filename).toMatch(/red-note-export-.*\.csv/);
      expect(result.mimeType).toBe('text/csv');
      expect(result.size).toBeGreaterThan(0);

      const lines = result.content.split('\n');
      expect(lines.length).toBeGreaterThan(2); // Header + at least 2 data rows

      // Check header
      const header = lines[0];
      expect(header).toContain('id');
      expect(header).toContain('title');
      expect(header).toContain('content');
      expect(header).toContain('author');

      // Check data rows - should have at least 2 posts
      expect(lines.length).toBeGreaterThanOrEqual(3); // Header + 2 data rows
      const csvContent = result.content;
      expect(csvContent).toContain('post-1');
      expect(csvContent).toContain('post-2');
    });

    it('should export posts as Markdown', async () => {
      const options: ExportOptions = {
        format: 'markdown',
        includeMetadata: true,
        includeCategories: true,
        includeTodos: true
      };

      const result = await exportService.exportPosts(options);

      expect(result.filename).toMatch(/red-note-export-.*\.md/);
      expect(result.mimeType).toBe('text/markdown');
      expect(result.size).toBeGreaterThan(0);

      const content = result.content;
      expect(content).toContain('# Red Note Export');
      expect(content).toContain('**Total Posts:** 2');
      expect(content).toContain('## Health Tips');
      expect(content).toContain('## Todo Items');
      expect(content).toContain('### Morning Exercise Routine');
      expect(content).toContain('### Grocery Shopping List');
    });

    it('should export with filters', async () => {
      const options: ExportOptions = {
        format: 'json',
        filters: {
          author: 'FitnessGuru'
        }
      };

      const result = await exportService.exportPosts(options);

      const exportData = JSON.parse(result.content);
      expect(exportData.posts).toHaveLength(1);
      expect(exportData.posts[0].author).toBe('FitnessGuru');
    });

    it('should handle empty results', async () => {
      const options: ExportOptions = {
        format: 'json',
        filters: {
          author: 'NonExistentAuthor'
        }
      };

      await expect(exportService.exportPosts(options)).rejects.toThrow('No posts found matching the specified criteria');
    });

    it('should call progress callback', async () => {
      const options: ExportOptions = {
        format: 'json'
      };

      const progressUpdates: any[] = [];
      const progressCallback = (progress: any) => {
        progressUpdates.push(progress);
      };

      await exportService.exportPosts(options, progressCallback);

      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(progressUpdates[0].status).toBe('preparing');
      expect(progressUpdates[progressUpdates.length - 1].status).toBe('complete');
    });

    it('should exclude optional data when requested', async () => {
      const options: ExportOptions = {
        format: 'json',
        includeMetadata: false,
        includeCategories: false,
        includeTodos: false,
        includeExtractedDates: false
      };

      const result = await exportService.exportPosts(options);

      const exportData = JSON.parse(result.content);
      const post = exportData.posts[0];

      expect(post.categories).toBeUndefined();
      expect(post.todo).toBeUndefined();
      expect(post.extractedDates).toBeUndefined();
    });
  });

  describe('validateExportOptions', () => {
    it('should validate format requirement', () => {
      const options = {} as ExportOptions;
      const errors = exportService.validateExportOptions(options);
      expect(errors).toContain('Export format is required');
    });

    it('should validate format values', () => {
      const options: ExportOptions = {
        format: 'invalid' as any
      };
      const errors = exportService.validateExportOptions(options);
      expect(errors).toContain('Export format must be json, csv, or markdown');
    });

    it('should validate filter parameters', () => {
      const options: ExportOptions = {
        format: 'json',
        filters: {
          page: 0,
          limit: 20000
        }
      };
      const errors = exportService.validateExportOptions(options);
      expect(errors).toContain('Page number must be greater than 0');
      expect(errors).toContain('Limit must be between 1 and 10000 for exports');
    });

    it('should pass validation for valid options', () => {
      const options: ExportOptions = {
        format: 'json',
        filters: {
          page: 1,
          limit: 100
        }
      };
      const errors = exportService.validateExportOptions(options);
      expect(errors).toHaveLength(0);
    });
  });

  describe('getExportStats', () => {
    it('should return export statistics', async () => {
      const stats = await exportService.getExportStats();

      expect(stats.totalPosts).toBe(2);
      expect(stats.totalCategories).toBe(2);
      expect(stats.totalTodos).toBe(1);
      expect(stats.completedTodos).toBe(0);
      expect(stats.postsWithImages).toBe(0);
      expect(stats.postsWithTags).toBe(2);
    });
  });

  describe('CSV formatting', () => {
    it('should handle special characters in CSV', async () => {
      // Create a post with special characters
      await postRepository.create({
        id: 'post-special',
        title: 'Post with "quotes" and, commas',
        content: 'Content with\nnewlines and "quotes"',
        author: 'TestAuthor',
        publishDate: new Date('2024-01-01'),
        saveDate: new Date('2024-01-01'),
        sourceUrl: 'https://example.com'
      });

      const options: ExportOptions = {
        format: 'csv'
      };

      const result = await exportService.exportPosts(options);
      const lines = result.content.split('\n');

      // Find the line with special characters
      const specialLine = lines.find(line => line.includes('post-special'));
      expect(specialLine).toBeDefined();

      // Should be properly quoted
      expect(specialLine).toContain('"Post with ""quotes"" and, commas"');
    });
  });

  describe('Markdown formatting', () => {
    it('should format posts correctly in Markdown', async () => {
      const options: ExportOptions = {
        format: 'markdown',
        includeCategories: true,
        includeTodos: true
      };

      const result = await exportService.exportPosts(options);
      const content = result.content;

      // Check structure
      expect(content).toContain('# Red Note Export');
      expect(content).toContain('## Health Tips');
      expect(content).toContain('### Morning Exercise Routine');
      expect(content).toContain('**Author:** FitnessGuru');
      expect(content).toContain('**Tags:** fitness, health, morning');

      // Check todo formatting
      expect(content).toContain('**Todo Information:**');
      expect(content).toContain('- Status: ⏳ Pending');
      expect(content).toContain('- Priority: 1');
    });
  });

  describe('Error handling', () => {
    it('should handle export errors gracefully', async () => {
      const options: ExportOptions = {
        format: 'json'
      };

      // Mock a database error
      const originalFindAll = postRepository.findAll;
      postRepository.findAll = jest.fn().mockRejectedValue(new Error('Database error'));

      const progressUpdates: any[] = [];
      const progressCallback = (progress: any) => {
        progressUpdates.push(progress);
      };

      await expect(exportService.exportPosts(options, progressCallback)).rejects.toThrow('Database error');

      // Should have error status in progress
      const errorUpdate = progressUpdates.find(update => update.status === 'error');
      expect(errorUpdate).toBeDefined();
      expect(errorUpdate.message).toBe('Database error');

      // Restore original method
      postRepository.findAll = originalFindAll;
    });
  });
});