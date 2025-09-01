import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';
import { SearchService } from '../../services/SearchService';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';

describe('Search and Filtering Integration Tests', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let searchService: SearchService;
  let postRepository: PostRepository;
  let categoryRepository: CategoryRepository;
  let todoRepository: TodoRepository;

  beforeAll(async () => {
    await closeDatabase();
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    
    postRepository = new PostRepository(db);
    categoryRepository = new CategoryRepository(db);
    todoRepository = new TodoRepository(db);
    searchService = new SearchService(db, postRepository, categoryRepository, todoRepository);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up all tables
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
      description: 'Cooking tutorials for testing'
    });

    const cuteCategory = await categoryRepository.create({
      id: 'cute-test-cat',
      name: 'Test Cute',
      type: 'cute',
      description: 'Cute content for testing'
    });

    // Create posts
    const posts = [
      {
        id: 'post-1',
        title: 'Complete React Project',
        content: 'Need to finish the React project by next Friday. Includes components, routing, and state management.',
        author: 'developer1',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post1',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-2',
        title: 'Chocolate Cake Recipe',
        content: 'Step-by-step guide to make delicious chocolate cake. Perfect for beginners.',
        author: 'baker123',
        publishDate: new Date('2024-01-10'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post2',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-3',
        title: 'Cute Puppy Photos',
        content: 'Adorable puppy pictures that will make your day better. So fluffy and cute!',
        author: 'petlover',
        publishDate: new Date('2024-01-12'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post3',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-4',
        title: 'JavaScript Tutorial',
        content: 'Learn JavaScript fundamentals: variables, functions, and objects.',
        author: 'coder456',
        publishDate: new Date('2024-01-14'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post4',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-5',
        title: 'Meeting Notes',
        content: 'Important meeting notes from project discussion. Action items and deadlines.',
        author: 'manager1',
        publishDate: new Date('2024-01-13'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post5',
        images: undefined,
        tags: undefined
      }
    ];

    for (const post of posts) {
      await postRepository.create(post);
    }

    // Assign categories
    await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 0.9, false);
    await categoryRepository.assignCategoryToPost('post-2', tutorialCategory.id, 0.8, false);
    await categoryRepository.assignCategoryToPost('post-3', cuteCategory.id, 0.95, false);
    await categoryRepository.assignCategoryToPost('post-4', tutorialCategory.id, 0.85, false);
    await categoryRepository.assignCategoryToPost('post-5', todoCategory.id, 0.7, false);

    // Create todo items
    await todoRepository.create({
      postId: 'post-1',
      deadline: new Date('2024-01-26'), // Next Friday
      priority: 8,
      customNotes: 'High priority project'
    });

    await todoRepository.create({
      postId: 'post-5',
      deadline: new Date('2024-01-20'),
      priority: 5,
      customNotes: 'Follow up on action items'
    });

    return { todoCategory, tutorialCategory, cuteCategory };
  };

  describe('Text Search', () => {
    it('should search across post titles and content', async () => {
      await createTestData();

      // Search for "React"
      const reactResults = await searchService.search({ query: 'React' });
      expect(reactResults.items).toHaveLength(1);
      expect(reactResults.items[0].post.title).toContain('React');

      // Search for "chocolate"
      const chocolateResults = await searchService.search({ query: 'chocolate' });
      expect(chocolateResults.items).toHaveLength(1);
      expect(chocolateResults.items[0].post.title).toContain('Chocolate');

      // Search for "tutorial" (should match both title and category)
      const tutorialResults = await searchService.search({ query: 'tutorial' });
      expect(tutorialResults.items.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle case-insensitive search', async () => {
      await createTestData();

      const upperCaseResults = await searchService.search({ query: 'REACT' });
      const lowerCaseResults = await searchService.search({ query: 'react' });
      const mixedCaseResults = await searchService.search({ query: 'React' });

      expect(upperCaseResults.items).toHaveLength(1);
      expect(lowerCaseResults.items).toHaveLength(1);
      expect(mixedCaseResults.items).toHaveLength(1);
      
      expect(upperCaseResults.items[0].post.id).toBe(lowerCaseResults.items[0].post.id);
      expect(lowerCaseResults.items[0].post.id).toBe(mixedCaseResults.items[0].post.id);
    });

    it('should search with partial matches', async () => {
      await createTestData();

      // Search for partial word
      const partialResults = await searchService.search({ query: 'choco' });
      expect(partialResults.items).toHaveLength(1);
      expect(partialResults.items[0].post.title).toContain('Chocolate');

      // Search for multiple words
      const multiWordResults = await searchService.search({ query: 'cute puppy' });
      expect(multiWordResults.items).toHaveLength(1);
      expect(multiWordResults.items[0].post.title).toContain('Cute Puppy');
    });

    it('should return empty results for non-matching search', async () => {
      await createTestData();

      const noResults = await searchService.search({ query: 'nonexistent' });
      expect(noResults.items).toHaveLength(0);
      expect(noResults.total).toBe(0);
    });
  });

  describe('Category Filtering', () => {
    it('should filter posts by category type', async () => {
      const { todoCategory, tutorialCategory, cuteCategory } = await createTestData();

      // Filter by todo category
      const todoResults = await searchService.search({
        categoryId: todoCategory.id
      });
      expect(todoResults.items).toHaveLength(2);
      expect(todoResults.items.every(item => ['post-1', 'post-5'].includes(item.post.id))).toBe(true);

      // Filter by tutorial category
      const tutorialResults = await searchService.search({
        categoryId: tutorialCategory.id
      });
      expect(tutorialResults.items).toHaveLength(2);
      expect(tutorialResults.items.every(item => ['post-2', 'post-4'].includes(item.post.id))).toBe(true);

      // Filter by cute category
      const cuteResults = await searchService.search({
        categoryId: cuteCategory.id
      });
      expect(cuteResults.items).toHaveLength(1);
      expect(cuteResults.items[0].post.id).toBe('post-3');
    });

    it('should combine text search with category filtering', async () => {
      const { todoCategory } = await createTestData();

      const combinedResults = await searchService.search({
        query: 'project',
        categoryId: todoCategory.id
      });
      
      expect(combinedResults.items).toHaveLength(1);
      expect(combinedResults.items[0].post.id).toBe('post-1');
    });
  });

  describe('Date Range Filtering', () => {
    it('should filter posts by publish date range', async () => {
      await createTestData();

      const dateRangeResults = await searchService.search({
        startDate: new Date('2024-01-12'),
        endDate: new Date('2024-01-15')
      });

      // Should include posts published between Jan 12-15
      expect(dateRangeResults.items.length).toBeGreaterThanOrEqual(3);
      
      const postIds = dateRangeResults.items.map(item => item.post.id);
      expect(postIds).toContain('post-3'); // Jan 12
      expect(postIds).toContain('post-5'); // Jan 13
      expect(postIds).toContain('post-4'); // Jan 14
      expect(postIds).toContain('post-1'); // Jan 15
    });

    it('should handle single date filtering', async () => {
      await createTestData();

      const singleDateResults = await searchService.search({
        startDate: new Date('2024-01-15'),
        endDate: new Date('2024-01-15')
      });

      expect(singleDateResults.items).toHaveLength(1);
      expect(singleDateResults.items[0].post.id).toBe('post-1');
    });
  });

  describe('Todo-specific Filtering', () => {
    it('should filter by completion status', async () => {
      await createTestData();

      // All todos should be incomplete initially
      const incompleteResults = await searchService.search({
        completed: false
      });
      expect(incompleteResults.items).toHaveLength(2);

      // Mark one todo as complete
      await todoRepository.markCompleted('post-1');

      const completedResults = await searchService.search({
        completed: true
      });
      expect(completedResults.items).toHaveLength(1);
      expect(completedResults.items[0].post.id).toBe('post-1');
    });

    it('should filter by priority range', async () => {
      await createTestData();

      const highPriorityResults = await searchService.search({
        priority: 8
      });
      expect(highPriorityResults.items).toHaveLength(1);
      expect(highPriorityResults.items[0].post.id).toBe('post-1');
    });
  });

  describe('Pagination and Sorting', () => {
    it('should paginate search results correctly', async () => {
      await createTestData();

      // Get first page
      const firstPage = await searchService.search({
        limit: 2,
        page: 1
      });
      expect(firstPage.items).toHaveLength(2);
      expect(firstPage.total).toBe(5);

      // Get second page
      const secondPage = await searchService.search({
        limit: 2,
        page: 2
      });
      expect(secondPage.items).toHaveLength(2);
      expect(secondPage.total).toBe(5);

      // Ensure no duplicate posts across pages
      const firstPageIds = firstPage.items.map(item => item.post.id);
      const secondPageIds = secondPage.items.map(item => item.post.id);
      const intersection = firstPageIds.filter(id => secondPageIds.includes(id));
      expect(intersection).toHaveLength(0);
    });
  });

  describe('Complex Filtering Combinations', () => {
    it('should handle multiple filter combinations', async () => {
      const { todoCategory } = await createTestData();

      const complexResults = await searchService.search({
        query: 'project',
        categoryId: todoCategory.id,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
        completed: false,
        limit: 10,
        page: 1
      });

      expect(complexResults.items).toHaveLength(1);
      expect(complexResults.items[0].post.id).toBe('post-1');
      expect(complexResults.items[0].post.title).toContain('React Project');
    });

    it('should return empty results when filters exclude all posts', async () => {
      const { cuteCategory } = await createTestData();

      const noMatchResults = await searchService.search({
        query: 'React',
        categoryId: cuteCategory.id // React post is not in cute category
      });

      expect(noMatchResults.items).toHaveLength(0);
      expect(noMatchResults.total).toBe(0);
    });
  });

  describe('Performance with Large Datasets', () => {
    it('should handle search efficiently with many posts', async () => {
      // Create a large number of posts
      const largeBatch = Array.from({ length: 100 }, (_, i) => ({
        id: `large-post-${i + 1}`,
        title: `Large Dataset Post ${i + 1}`,
        content: `Content for post ${i + 1} with various keywords like test, sample, data`,
        author: `user${i + 1}`,
        publishDate: new Date(2024, 0, (i % 30) + 1), // Spread across January
        saveDate: new Date('2024-01-16'),
        sourceUrl: `https://example.com/large-post-${i + 1}`,
        images: undefined,
        tags: undefined
      }));

      for (const post of largeBatch) {
        await postRepository.create(post);
      }

      const startTime = Date.now();
      const searchResults = await searchService.search({
        query: 'test',
        limit: 20,
        page: 1
      });
      const endTime = Date.now();

      // Should complete search quickly
      expect(endTime - startTime).toBeLessThan(1000); // Less than 1 second
      
      // Should find matching posts
      expect(searchResults.items.length).toBeGreaterThan(0);
      expect(searchResults.total).toBeGreaterThan(0);
    });
  });
});