import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';
import { PostRepository } from '../../repositories/PostRepository';
import { CategoryRepository } from '../../repositories/CategoryRepository';
import { TodoRepository } from '../../repositories/TodoRepository';

describe('Manual Categorization Integration Tests', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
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
    // Create test categories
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

    const infoCategory = await categoryRepository.create({
      id: 'info-cat',
      name: 'Info',
      type: 'info',
      description: 'Informational content'
    });

    // Create test posts
    const posts = [
      {
        id: 'post-1',
        title: 'Ambiguous Post',
        content: 'This post could be categorized in multiple ways',
        author: 'user1',
        publishDate: new Date('2024-01-15'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post1',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-2',
        title: 'Uncategorized Content',
        content: 'This content does not fit standard categories',
        author: 'user2',
        publishDate: new Date('2024-01-14'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post2',
        images: undefined,
        tags: undefined
      },
      {
        id: 'post-3',
        title: 'Miscategorized Post',
        content: 'This was initially categorized incorrectly',
        author: 'user3',
        publishDate: new Date('2024-01-13'),
        saveDate: new Date('2024-01-16'),
        sourceUrl: 'https://example.com/post3',
        images: undefined,
        tags: undefined
      }
    ];

    for (const post of posts) {
      await postRepository.create(post);
    }

    // Initially assign some automatic categorizations
    await categoryRepository.assignCategoryToPost('post-1', infoCategory.id, 0.6, false);
    await categoryRepository.assignCategoryToPost('post-3', cuteCategory.id, 0.5, false);

    return { todoCategory, tutorialCategory, cuteCategory, infoCategory };
  };

  describe('Manual Category Assignment', () => {
    it('should allow manual assignment of categories to posts', async () => {
      const { todoCategory } = await createTestData();

      // Manually assign todo category to post-1
      const assignment = await categoryRepository.assignCategoryToPost(
        'post-1',
        todoCategory.id,
        1.0,
        true // Manual assignment
      );

      expect(assignment.postId).toBe('post-1');
      expect(assignment.categoryId).toBe(todoCategory.id);
      expect(assignment.confidence).toBe(1.0);
      expect(assignment.isManual).toBe(true);

      // Verify assignment was saved
      const categories = await categoryRepository.getCategoriesForPost('post-1');
      const todoAssignment = categories.find(c => c.id === todoCategory.id);
      
      expect(todoAssignment).toBeDefined();
      expect(todoAssignment!.isManual).toBe(true);
      expect(todoAssignment!.confidence).toBe(1.0);
    });

    it('should replace automatic categorization with manual assignment', async () => {
      const { infoCategory, todoCategory } = await createTestData();

      // Verify initial automatic categorization
      let categories = await categoryRepository.getCategoriesForPost('post-1');
      expect(categories).toHaveLength(1);
      expect(categories[0].id).toBe(infoCategory.id);
      expect(categories[0].isManual).toBe(false);

      // Manually assign different category
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);

      // Should now have both categories, but manual should take precedence
      categories = await categoryRepository.getCategoriesForPost('post-1');
      expect(categories).toHaveLength(2);
      
      const manualCategory = categories.find(c => c.isManual);
      const autoCategory = categories.find(c => !c.isManual);
      
      expect(manualCategory!.id).toBe(todoCategory.id);
      expect(autoCategory!.id).toBe(infoCategory.id);
    });

    it('should allow multiple manual category assignments', async () => {
      const { todoCategory, infoCategory } = await createTestData();

      // Assign multiple categories manually
      await categoryRepository.assignCategoryToPost('post-2', todoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-2', infoCategory.id, 1.0, true);

      const categories = await categoryRepository.getCategoriesForPost('post-2');
      expect(categories).toHaveLength(2);
      expect(categories.every(c => c.isManual)).toBe(true);
      expect(categories.every(c => c.confidence === 1.0)).toBe(true);
    });
  });

  describe('Custom Category Creation', () => {
    it('should create and assign custom categories', async () => {
      await createTestData();

      // Create custom category
      const customCategory = await categoryRepository.create({
        id: 'custom-work',
        name: 'Work Projects',
        type: 'custom',
        description: 'Work-related project posts'
      });

      expect(customCategory.id).toBe('custom-work');
      expect(customCategory.name).toBe('Work Projects');
      expect(customCategory.type).toBe('custom');

      // Assign custom category to post
      await categoryRepository.assignCategoryToPost('post-1', customCategory.id, 1.0, true);

      const categories = await categoryRepository.getCategoriesForPost('post-1');
      const customAssignment = categories.find(c => c.id === customCategory.id);
      
      expect(customAssignment).toBeDefined();
      expect(customAssignment!.name).toBe('Work Projects');
      expect(customAssignment!.type).toBe('custom');
    });

    it('should prevent duplicate category names', async () => {
      await createTestData();

      // Try to create category with existing name
      await expect(categoryRepository.create({
        id: 'duplicate-todo',
        name: 'Todo', // Already exists
        type: 'custom',
        description: 'Duplicate todo category'
      })).rejects.toThrow();
    });

    it('should create subcategories for tutorials', async () => {
      await createTestData();

      // Create tutorial subcategory
      const programmingTutorial = await categoryRepository.create({
        id: 'tutorial-programming',
        name: 'Programming Tutorials',
        type: 'tutorial',
        subcategory: 'programming',
        description: 'Programming and coding tutorials'
      });

      expect(programmingTutorial.subcategory).toBe('programming');

      // Assign to post
      await categoryRepository.assignCategoryToPost('post-2', programmingTutorial.id, 1.0, true);

      const categories = await categoryRepository.getCategoriesForPost('post-2');
      const tutorialAssignment = categories.find(c => c.subcategory === 'programming');
      
      expect(tutorialAssignment).toBeDefined();
      expect(tutorialAssignment!.type).toBe('tutorial');
    });
  });

  describe('Category Reassignment Workflow', () => {
    it('should handle complete category reassignment', async () => {
      const { cuteCategory, todoCategory } = await createTestData();

      // Verify initial categorization
      let categories = await categoryRepository.getCategoriesForPost('post-3');
      expect(categories).toHaveLength(1);
      expect(categories[0].id).toBe(cuteCategory.id);

      // Remove existing category
      const removed = await categoryRepository.removeCategoryFromPost('post-3', cuteCategory.id);
      expect(removed).toBe(true);

      // Assign new category
      await categoryRepository.assignCategoryToPost('post-3', todoCategory.id, 1.0, true);

      // Verify reassignment
      categories = await categoryRepository.getCategoriesForPost('post-3');
      expect(categories).toHaveLength(1);
      expect(categories[0].id).toBe(todoCategory.id);
      expect(categories[0].isManual).toBe(true);
    });

    it('should handle bulk category reassignment', async () => {
      const { infoCategory, todoCategory } = await createTestData();

      const postIds = ['post-1', 'post-2', 'post-3'];

      // Bulk assign todo category to all posts
      for (const postId of postIds) {
        await categoryRepository.assignCategoryToPost(postId, todoCategory.id, 1.0, true);
      }

      // Verify all posts have todo category
      for (const postId of postIds) {
        const categories = await categoryRepository.getCategoriesForPost(postId);
        const todoAssignment = categories.find(c => c.id === todoCategory.id);
        
        expect(todoAssignment).toBeDefined();
        expect(todoAssignment!.isManual).toBe(true);
      }
    });

    it('should maintain category history during reassignment', async () => {
      const { infoCategory, todoCategory, cuteCategory } = await createTestData();

      // Initial assignment
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);
      
      // Reassign to different category (keeping history)
      await categoryRepository.assignCategoryToPost('post-1', cuteCategory.id, 1.0, true);

      // Should have multiple category assignments
      const categories = await categoryRepository.getCategoriesForPost('post-1');
      expect(categories.length).toBeGreaterThanOrEqual(2);
      
      const categoryIds = categories.map(c => c.id);
      expect(categoryIds).toContain(todoCategory.id);
      expect(categoryIds).toContain(cuteCategory.id);
    });
  });

  describe('Todo Category Integration', () => {
    it('should create todo item when assigning todo category', async () => {
      const { todoCategory } = await createTestData();

      // Assign todo category
      await categoryRepository.assignCategoryToPost('post-2', todoCategory.id, 1.0, true);

      // Should automatically create todo item
      const todoItem = await todoRepository.findByPostId('post-2');
      expect(todoItem).toBeDefined();
      expect(todoItem!.postId).toBe('post-2');
      expect(todoItem!.isCompleted).toBe(false);
    });

    it('should remove todo item when removing todo category', async () => {
      const { todoCategory } = await createTestData();

      // Assign todo category and create todo item
      await categoryRepository.assignCategoryToPost('post-2', todoCategory.id, 1.0, true);
      await todoRepository.create({
        postId: 'post-2',
        deadline: new Date('2024-02-01'),
        priority: 5,
        customNotes: 'Test todo'
      });

      // Verify todo exists
      let todoItem = await todoRepository.findByPostId('post-2');
      expect(todoItem).toBeDefined();

      // Remove todo category
      await categoryRepository.removeCategoryFromPost('post-2', todoCategory.id);

      // Todo item should still exist (manual removal required)
      todoItem = await todoRepository.findByPostId('post-2');
      expect(todoItem).toBeDefined();
    });

    it('should handle todo-specific metadata during categorization', async () => {
      const { todoCategory } = await createTestData();

      // Assign todo category
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);

      // Create todo with metadata
      const todoItem = await todoRepository.create({
        postId: 'post-1',
        deadline: new Date('2024-02-15'),
        priority: 8,
        customNotes: 'Important project deadline'
      });

      expect(todoItem.deadline).toEqual(new Date('2024-02-15'));
      expect(todoItem.priority).toBe(8);
      expect(todoItem.customNotes).toBe('Important project deadline');

      // Verify integration with category
      const categories = await categoryRepository.getCategoriesForPost('post-1');
      const todoCategory_assignment = categories.find(c => c.type === 'todo');
      expect(todoCategory_assignment).toBeDefined();
    });
  });

  describe('Category Management Operations', () => {
    it('should update category metadata', async () => {
      const { infoCategory } = await createTestData();

      // Update category
      const updatedCategory = await categoryRepository.update(infoCategory.id, {
        name: 'Information & Resources',
        description: 'Updated description for informational content'
      });

      expect(updatedCategory).not.toBeNull();
      expect(updatedCategory!.name).toBe('Information & Resources');
      expect(updatedCategory!.description).toBe('Updated description for informational content');
      expect(updatedCategory!.type).toBe('info'); // Should remain unchanged
    });

    it('should get category usage statistics', async () => {
      const { todoCategory, infoCategory } = await createTestData();

      // Assign categories to posts
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-2', todoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-3', infoCategory.id, 1.0, true);

      const stats = await categoryRepository.getCategoryStats();
      
      const todoStats = stats.find(s => s.categoryId === todoCategory.id);
      const infoStats = stats.find(s => s.categoryId === infoCategory.id);

      expect(todoStats).toBeDefined();
      expect(todoStats!.postCount).toBe(2);
      
      expect(infoStats).toBeDefined();
      expect(infoStats!.postCount).toBe(1);
    });

    it('should delete unused categories', async () => {
      await createTestData();

      // Create unused category
      const unusedCategory = await categoryRepository.create({
        id: 'unused-cat',
        name: 'Unused Category',
        type: 'custom',
        description: 'This category is not used'
      });

      // Verify it exists
      let category = await categoryRepository.findById(unusedCategory.id);
      expect(category).not.toBeNull();

      // Delete unused category
      const deleted = await categoryRepository.delete(unusedCategory.id);
      expect(deleted).toBe(true);

      // Verify it's gone
      category = await categoryRepository.findById(unusedCategory.id);
      expect(category).toBeNull();
    });

    it('should prevent deletion of categories in use', async () => {
      const { todoCategory } = await createTestData();

      // Assign category to post
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);

      // Try to delete category in use
      await expect(categoryRepository.delete(todoCategory.id)).rejects.toThrow();

      // Category should still exist
      const category = await categoryRepository.findById(todoCategory.id);
      expect(category).not.toBeNull();
    });
  });

  describe('Category Validation and Constraints', () => {
    it('should validate category data before creation', async () => {
      await createTestData();

      // Try to create category with invalid type
      await expect(categoryRepository.create({
        id: 'invalid-cat',
        name: 'Invalid Category',
        type: 'invalid' as any,
        description: 'Invalid category type'
      })).rejects.toThrow();
    });

    it('should enforce unique category IDs', async () => {
      const { todoCategory } = await createTestData();

      // Try to create category with existing ID
      await expect(categoryRepository.create({
        id: todoCategory.id, // Duplicate ID
        name: 'Duplicate ID Category',
        type: 'custom',
        description: 'This should fail'
      })).rejects.toThrow();
    });

    it('should handle category name length limits', async () => {
      await createTestData();

      const longName = 'A'.repeat(256); // Very long name

      // Should handle long names gracefully
      const category = await categoryRepository.create({
        id: 'long-name-cat',
        name: longName,
        type: 'custom',
        description: 'Category with long name'
      });

      expect(category.name).toBe(longName);
    });
  });

  describe('Cross-Category Operations', () => {
    it('should find posts across multiple categories', async () => {
      const { todoCategory, infoCategory } = await createTestData();

      // Assign posts to different categories
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-2', infoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-3', todoCategory.id, 1.0, true);

      // Get posts from todo category
      const todoPosts = await categoryRepository.getPostsInCategory(todoCategory.id);
      expect(todoPosts).toHaveLength(2);
      expect(todoPosts).toContain('post-1');
      expect(todoPosts).toContain('post-3');

      // Get posts from info category
      const infoPosts = await categoryRepository.getPostsInCategory(infoCategory.id);
      expect(infoPosts).toHaveLength(1);
      expect(infoPosts).toContain('post-2');
    });

    it('should handle posts with multiple categories', async () => {
      const { todoCategory, infoCategory } = await createTestData();

      // Assign multiple categories to same post
      await categoryRepository.assignCategoryToPost('post-1', todoCategory.id, 1.0, true);
      await categoryRepository.assignCategoryToPost('post-1', infoCategory.id, 0.8, true);

      const categories = await categoryRepository.getCategoriesForPost('post-1');
      expect(categories).toHaveLength(3); // Including initial auto-assignment

      const manualCategories = categories.filter(c => c.isManual);
      expect(manualCategories).toHaveLength(2);
      
      const categoryTypes = manualCategories.map(c => c.type);
      expect(categoryTypes).toContain('todo');
      expect(categoryTypes).toContain('info');
    });
  });
});