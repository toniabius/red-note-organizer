import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';
import { RedNoteImporter } from '../../services/RedNoteImporter';
import { ImportProcessor } from '../../services/ImportProcessor';
import { CategorizationEngine } from '../../services/CategorizationEngine';
import { DateExtractionService } from '../../services/DateExtractionService';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';
import { ExtractedDateRepository } from '../../repositories/ExtractedDateRepository';

describe('Import Workflow Integration Tests', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let redNoteImporter: RedNoteImporter;
  let importProcessor: ImportProcessor;
  let categorizationEngine: CategorizationEngine;
  let dateExtractionService: DateExtractionService;
  let postRepository: PostRepository;
  let categoryRepository: CategoryRepository;
  let todoRepository: TodoRepository;
  let extractedDateRepository: ExtractedDateRepository;

  beforeAll(async () => {
    await closeDatabase();
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    
    // Initialize repositories
    postRepository = new PostRepository(db);
    categoryRepository = new CategoryRepository(db);
    todoRepository = new TodoRepository(db);
    extractedDateRepository = new ExtractedDateRepository(db);
    
    // Initialize services
    categorizationEngine = new CategorizationEngine();
    dateExtractionService = new DateExtractionService();
    redNoteImporter = new RedNoteImporter();
    importProcessor = new ImportProcessor(
      redNoteImporter,
      categorizationEngine,
      dateExtractionService,
      postRepository,
      categoryRepository,
      todoRepository,
      extractedDateRepository
    );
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
    await db.exec('DELETE FROM categories WHERE type = "custom"');
  });

  describe('Complete Import Workflow', () => {
    it('should import, categorize, and process posts end-to-end', async () => {
      // Mock Red Note API responses
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Complete project by March 15th',
          content: 'Need to finish the web development project by March 15th, 2024. This includes frontend, backend, and testing.',
          author: 'user1',
          publish_time: '2024-01-15T10:00:00Z',
          save_time: '2024-01-16T09:00:00Z',
          note_url: 'https://xiaohongshu.com/post1',
          images: [],
          tags: ['work', 'project']
        },
        {
          id: 'post-2',
          title: 'Chocolate Cake Recipe',
          content: 'How to make the perfect chocolate cake: 1. Mix ingredients 2. Bake at 350°F for 30 minutes 3. Cool and frost',
          author: 'baker123',
          publish_time: '2024-01-10T14:30:00Z',
          save_time: '2024-01-16T15:00:00Z',
          note_url: 'https://xiaohongshu.com/post2',
          images: ['cake1.jpg', 'cake2.jpg'],
          tags: ['recipe', 'baking']
        },
        {
          id: 'post-3',
          title: 'Cute Cat Photos',
          content: 'Look at these adorable cats! So fluffy and cute 😻',
          author: 'catlover',
          publish_time: '2024-01-12T16:45:00Z',
          save_time: '2024-01-16T17:00:00Z',
          note_url: 'https://xiaohongshu.com/post3',
          images: ['cat1.jpg', 'cat2.jpg', 'cat3.jpg'],
          tags: ['cats', 'cute', 'pets']
        }
      ];

      // Mock the RedNoteImporter to return our test data
      jest.spyOn(redNoteImporter, 'importPosts').mockResolvedValue({
        totalPosts: 3,
        successfulImports: 3,
        failedImports: 0,
        errors: []
      });

      // Mock the fetchSavedPosts method to return our mock data
      jest.spyOn(redNoteImporter as any, 'fetchSavedPostsWithRetry').mockResolvedValue(mockPosts);

      // Process the import
      const importRequest = {
        userId: 'test-user',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      const result = await importProcessor.processImport(importRequest);

      // Verify import results
      expect(result.totalPosts).toBe(3);
      expect(result.successfulImports).toBe(3);
      expect(result.failedImports).toBe(0);

      // Verify posts were saved to database
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(3);

      // Verify categorization occurred
      const todoPost = allPosts.find(p => p.title.includes('Complete project'));
      const tutorialPost = allPosts.find(p => p.title.includes('Recipe'));
      const cutePost = allPosts.find(p => p.title.includes('Cute Cat'));

      expect(todoPost).toBeDefined();
      expect(tutorialPost).toBeDefined();
      expect(cutePost).toBeDefined();

      // Verify categories were assigned
      const todoCategories = await categoryRepository.getCategoriesForPost(todoPost!.id);
      const tutorialCategories = await categoryRepository.getCategoriesForPost(tutorialPost!.id);
      const cuteCategories = await categoryRepository.getCategoriesForPost(cutePost!.id);

      expect(todoCategories.some(c => c.type === 'todo')).toBe(true);
      expect(tutorialCategories.some(c => c.type === 'tutorial')).toBe(true);
      expect(cuteCategories.some(c => c.type === 'cute')).toBe(true);

      // Verify todo item was created for the project post
      const todoItem = await todoRepository.findByPostId(todoPost!.id);
      expect(todoItem).toBeDefined();
      expect(todoItem!.isCompleted).toBe(false);

      // Verify date extraction occurred
      const extractedDates = await extractedDateRepository.findByPostId(todoPost!.id);
      expect(extractedDates.length).toBeGreaterThan(0);
      
      const deadline = extractedDates.find(d => d.type === 'deadline');
      expect(deadline).toBeDefined();
      expect(deadline!.date.getMonth()).toBe(2); // March (0-indexed)
      expect(deadline!.date.getDate()).toBe(15);
    });

    it('should handle partial failures gracefully', async () => {
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Valid Post',
          content: 'This is a valid post',
          author: 'user1',
          publish_time: '2024-01-15T10:00:00Z',
          save_time: '2024-01-16T09:00:00Z',
          note_url: 'https://xiaohongshu.com/post1',
          images: [],
          tags: []
        },
        {
          id: 'post-2',
          title: 'Invalid Post',
          content: 'This post has invalid data',
          author: 'user2',
          publish_time: 'invalid-date', // Invalid date format
          save_time: '2024-01-16T09:00:00Z',
          note_url: 'https://xiaohongshu.com/post2',
          images: [],
          tags: []
        }
      ];

      jest.spyOn(redNoteImporter as any, 'fetchSavedPostsWithRetry').mockResolvedValue(mockPosts);

      const importRequest = {
        userId: 'test-user',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      const result = await importProcessor.processImport(importRequest);

      // Should have processed 1 valid post and 1 failed post
      expect(result.totalPosts).toBe(2);
      expect(result.successfulImports).toBe(1);
      expect(result.failedImports).toBe(1);
      expect(result.errors).toHaveLength(1);

      // Verify only valid post was saved
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(1);
      expect(allPosts[0].title).toBe('Valid Post');
    });

    it('should handle categorization engine failures', async () => {
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Test Post',
          content: 'This is a test post',
          author: 'user1',
          publish_time: '2024-01-15T10:00:00Z',
          save_time: '2024-01-16T09:00:00Z',
          note_url: 'https://xiaohongshu.com/post1',
          images: [],
          tags: []
        }
      ];

      jest.spyOn(redNoteImporter as any, 'fetchSavedPostsWithRetry').mockResolvedValue(mockPosts);
      
      // Mock categorization engine to fail
      jest.spyOn(categorizationEngine, 'categorizePost').mockRejectedValue(new Error('Categorization failed'));

      const importRequest = {
        userId: 'test-user',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      const result = await importProcessor.processImport(importRequest);

      // Should still import the post even if categorization fails
      expect(result.successfulImports).toBe(1);
      
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(1);

      // Post should have no categories assigned due to categorization failure
      const categories = await categoryRepository.getCategoriesForPost(allPosts[0].id);
      expect(categories).toHaveLength(0);
    });

    it('should handle date extraction failures', async () => {
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Post with dates',
          content: 'Complete task by tomorrow',
          author: 'user1',
          publish_time: '2024-01-15T10:00:00Z',
          save_time: '2024-01-16T09:00:00Z',
          note_url: 'https://xiaohongshu.com/post1',
          images: [],
          tags: []
        }
      ];

      jest.spyOn(redNoteImporter as any, 'fetchSavedPostsWithRetry').mockResolvedValue(mockPosts);
      
      // Mock date extraction to fail
      jest.spyOn(dateExtractionService, 'extractDates').mockRejectedValue(new Error('Date extraction failed') as never);

      const importRequest = {
        userId: 'test-user',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      const result = await importProcessor.processImport(importRequest);

      // Should still import the post even if date extraction fails
      expect(result.successfulImports).toBe(1);
      
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(1);

      // Should have no extracted dates due to extraction failure
      const extractedDates = await extractedDateRepository.findByPostId(allPosts[0].id);
      expect(extractedDates).toHaveLength(0);
    });
  });

  describe('Batch Processing', () => {
    it('should handle large batches of posts efficiently', async () => {
      // Create a large batch of mock posts
      const mockPosts = Array.from({ length: 50 }, (_, i) => ({
        id: `post-${i + 1}`,
        title: `Test Post ${i + 1}`,
        content: `This is test post number ${i + 1}`,
        author: `user${i + 1}`,
        publish_time: '2024-01-15T10:00:00Z',
        save_time: '2024-01-16T09:00:00Z',
        note_url: `https://xiaohongshu.com/post${i + 1}`,
        images: [],
        tags: []
      }));

      jest.spyOn(redNoteImporter as any, 'fetchSavedPostsWithRetry').mockResolvedValue(mockPosts);

      const importRequest = {
        userId: 'test-user',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31')
      };

      const startTime = Date.now();
      const result = await importProcessor.processImport(importRequest);
      const endTime = Date.now();

      // Verify all posts were processed
      expect(result.totalPosts).toBe(50);
      expect(result.successfulImports).toBe(50);
      expect(result.failedImports).toBe(0);

      // Verify performance (should complete within reasonable time)
      const processingTime = endTime - startTime;
      expect(processingTime).toBeLessThan(10000); // Less than 10 seconds

      // Verify all posts were saved
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(50);
    });
  });
});