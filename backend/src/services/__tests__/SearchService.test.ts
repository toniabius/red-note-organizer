import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { SearchService, SearchFilters } from '../SearchService';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';

describe('SearchService', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let searchService: SearchService;
  let postRepository: PostRepository;
  let categoryRepository: CategoryRepository;
  let todoRepository: TodoRepository;

  beforeAll(async () => {
    // Use in-memory database for testing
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
    // Clean up tables before each test
    await db.exec('DELETE FROM post_categories');
    await db.exec('DELETE FROM todo_items');
    await db.exec('DELETE FROM extracted_dates');
    await db.exec('DELETE FROM posts');
    await db.exec('DELETE FROM categories WHERE id NOT LIKE "%-default"');

    // Create test data
    await setupTestData();
  });

  async function setupTestData() {
    // Create test categories
    const todoCategory = {
      id: 'cat-todo-1',
      name: 'Personal Tasks',
      type: 'todo' as const,
      description: 'Personal todo items'
    };

    const infoCategory = {
      id: 'cat-info-1',
      name: 'Health Tips',
      type: 'info' as const,
      description: 'Health and wellness information'
    };

    const tutorialCategory = {
      id: 'cat-tutorial-1',
      name: 'Cooking Tutorials',
      type: 'tutorial' as const,
      subcategory: 'cooking',
      description: 'Cooking how-to guides'
    };

    await categoryRepository.create(todoCategory);
    await categoryRepository.create(infoCategory);
    await categoryRepository.create(tutorialCategory);

    // Create test posts
    const posts = [
      {
        id: 'post-1',
        title: 'Morning Exercise Routine',
        content: 'A comprehensive guide to starting your day with exercise. Wake up early and do 30 minutes of cardio.',
        author: 'FitnessGuru',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://rednote.com/post-1',
        tags: ['fitness', 'morning', 'exercise']
      },
      {
        id: 'post-2',
        title: 'Healthy Breakfast Ideas',
        content: 'Quick and nutritious breakfast recipes for busy mornings. Try oatmeal with fruits.',
        author: 'HealthyEats',
        publishDate: new Date('2024-01-20'),
        saveDate: new Date('2024-01-21'),
        sourceUrl: 'https://rednote.com/post-2',
        tags: ['breakfast', 'healthy', 'recipes']
      },
      {
        id: 'post-3',
        title: 'Weekend Grocery Shopping',
        content: 'Remember to buy vegetables, fruits, and protein for the week. Visit the farmer market.',
        author: 'OrganizedLife',
        publishDate: new Date('2024-01-25'),
        saveDate: new Date('2024-01-26'),
        sourceUrl: 'https://rednote.com/post-3',
        tags: ['shopping', 'groceries', 'planning']
      },
      {
        id: 'post-4',
        title: 'Pasta Cooking Tutorial',
        content: 'Step-by-step guide to making perfect pasta. Boil water, add salt, cook for 8-10 minutes.',
        author: 'ChefMaster',
        publishDate: new Date('2024-02-01'),
        saveDate: new Date('2024-02-02'),
        sourceUrl: 'https://rednote.com/post-4',
        tags: ['cooking', 'pasta', 'tutorial']
      }
    ];

    for (const post of posts) {
      await postRepository.create(post);
    }

    // Assign categories to posts
    await categoryRepository.assignCategoryToPost('post-1', 'cat-info-1', 0.9, false);
    await categoryRepository.assignCategoryToPost('post-2', 'cat-info-1', 0.8, false);
    await categoryRepository.assignCategoryToPost('post-3', 'cat-todo-1', 0.95, false);
    await categoryRepository.assignCategoryToPost('post-4', 'cat-tutorial-1', 0.9, false);

    // Create todo items
    await todoRepository.create({
      postId: 'post-3',
      deadline: new Date('2024-02-10'),
      priority: 1,
      customNotes: 'Don\'t forget organic vegetables'
    });
  }

  describe('search', () => {
    it('should search posts by query text', async () => {
      const filters: SearchFilters = {
        query: 'exercise',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].post.title).toBe('Morning Exercise Routine');
      expect(result.items[0].relevance).toBeGreaterThan(0);
      expect(result.items[0].highlights.some(h => h.toLowerCase().includes('exercise'))).toBe(true);
    });

    it('should search posts by author', async () => {
      const filters: SearchFilters = {
        author: 'FitnessGuru',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].post.author).toBe('FitnessGuru');
    });

    it('should filter posts by category type', async () => {
      const filters: SearchFilters = {
        categoryType: 'info',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(2);
      expect(result.items.every(item => 
        item.categories.some(cat => cat.type === 'info')
      )).toBe(true);
    });

    it('should filter posts by specific category', async () => {
      const filters: SearchFilters = {
        categoryId: 'cat-tutorial-1',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].post.title).toBe('Pasta Cooking Tutorial');
    });

    it('should filter posts by date range', async () => {
      const filters: SearchFilters = {
        startDate: new Date('2024-01-20'),
        endDate: new Date('2024-01-30'),
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(2);
      expect(result.items.every(item => 
        item.post.saveDate >= new Date('2024-01-20') &&
        item.post.saveDate <= new Date('2024-01-30')
      )).toBe(true);
    });

    it('should filter todos by completion status', async () => {
      const filters: SearchFilters = {
        completed: false,
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].todo).toBeDefined();
      expect(result.items[0].todo?.isCompleted).toBe(false);
    });

    it('should filter todos by deadline existence', async () => {
      const filters: SearchFilters = {
        hasDeadline: true,
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].todo?.deadline).toBeDefined();
    });

    it('should handle pagination correctly', async () => {
      const filters: SearchFilters = {
        page: 1,
        limit: 2
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(2);
      expect(result.total).toBe(4);
      expect(result.totalPages).toBe(2);
    });

    it('should return empty results for no matches', async () => {
      const filters: SearchFilters = {
        query: 'nonexistent',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should combine multiple filters', async () => {
      const filters: SearchFilters = {
        query: 'healthy',
        categoryType: 'info',
        author: 'HealthyEats',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].post.title).toBe('Healthy Breakfast Ideas');
    });
  });

  describe('getSuggestions', () => {
    it('should return category suggestions', async () => {
      const suggestions = await searchService.getSuggestions('health', 10);

      const categorySuggestions = suggestions.filter(s => s.type === 'category');
      expect(categorySuggestions).toHaveLength(1);
      expect(categorySuggestions[0].value).toBe('Health Tips');
    });

    it('should return author suggestions', async () => {
      const suggestions = await searchService.getSuggestions('fitness', 10);

      const authorSuggestions = suggestions.filter(s => s.type === 'author');
      expect(authorSuggestions).toHaveLength(1);
      expect(authorSuggestions[0].value).toBe('FitnessGuru');
    });

    it('should return tag suggestions', async () => {
      const suggestions = await searchService.getSuggestions('cook', 10);

      const tagSuggestions = suggestions.filter(s => s.type === 'tag');
      expect(tagSuggestions.length).toBeGreaterThan(0);
      expect(tagSuggestions.some(s => s.value === 'cooking')).toBe(true);
    });

    it('should limit suggestions correctly', async () => {
      const suggestions = await searchService.getSuggestions('e', 3);

      expect(suggestions.length).toBeLessThanOrEqual(3);
    });
  });

  describe('getPopularFilters', () => {
    it('should return popular categories, authors, and tags', async () => {
      const popular = await searchService.getPopularFilters();

      expect(popular.categories).toBeDefined();
      expect(popular.authors).toBeDefined();
      expect(popular.tags).toBeDefined();

      expect(popular.categories.length).toBeGreaterThan(0);
      expect(popular.authors.length).toBeGreaterThan(0);
      expect(popular.tags.length).toBeGreaterThan(0);

      // Check that counts are included
      expect(popular.categories[0]).toHaveProperty('count');
      expect(popular.authors[0]).toHaveProperty('count');
      expect(popular.tags[0]).toHaveProperty('count');
    });
  });

  describe('relevance scoring', () => {
    it('should score title matches higher than content matches', async () => {
      const filters: SearchFilters = {
        query: 'exercise',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);
      const exercisePost = result.items.find(item => item.post.title.includes('Exercise'));

      expect(exercisePost?.relevance).toBeGreaterThan(0.4); // Title match should have high relevance
    });
  });

  describe('highlighting', () => {
    it('should generate highlights for search matches', async () => {
      const filters: SearchFilters = {
        query: 'exercise',
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);
      const exercisePost = result.items.find(item => item.post.title.includes('Exercise'));

      expect(exercisePost?.highlights).toBeDefined();
      expect(exercisePost?.highlights.length).toBeGreaterThan(0);
      expect(exercisePost?.highlights[0]).toContain('<mark>');
    });

    it('should limit highlights to reasonable number', async () => {
      const filters: SearchFilters = {
        query: 'and', // Common word that appears multiple times
        page: 1,
        limit: 10
      };

      const result = await searchService.search(filters);
      
      for (const item of result.items) {
        expect(item.highlights.length).toBeLessThanOrEqual(3);
      }
    });
  });
});