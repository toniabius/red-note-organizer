import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { CategoryRepository, CategoryWithMetadata } from '../CategoryRepository';
import { PostRepository } from '../PostRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';

describe('CategoryRepository', () => {
    let db: Database<sqlite3.Database, sqlite3.Statement>;
    let categoryRepository: CategoryRepository;
    let postRepository: PostRepository;

    beforeAll(async () => {
        // Close any existing connection and force a new one
        await closeDatabase();
        process.env.DB_PATH = ':memory:';
        await initializeDatabase();
        db = await getDatabase();
        categoryRepository = new CategoryRepository(db);
        postRepository = new PostRepository(db);
    });

    afterAll(async () => {
        await closeDatabase();
    });

    beforeEach(async () => {
        // Clean up categories and post_categories tables before each test
        await db.exec('DELETE FROM post_categories');
        await db.exec('DELETE FROM categories WHERE type = "custom"');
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

    const createSampleCategory = (suffix: string = '1'): Omit<CategoryWithMetadata, 'createdAt'> => ({
        id: `test-cat-repo-${suffix}`,
        name: `TestCatRepo${suffix}`,
        type: 'custom',
        description: `Test category ${suffix}`
    });

    describe('create', () => {
        it('should create a new category', async () => {
            const categoryData = createSampleCategory('unique-1');
            const createdCategory = await categoryRepository.create(categoryData);

            expect(createdCategory.id).toBe(categoryData.id);
            expect(createdCategory.name).toBe(categoryData.name);
            expect(createdCategory.type).toBe(categoryData.type);
            expect(createdCategory.description).toBe(categoryData.description);
            expect(createdCategory.createdAt).toBeInstanceOf(Date);
        });

        it('should create category with subcategory', async () => {
            const categoryData = {
                id: 'test-tutorial-sub-repo',
                name: 'UniqueTestTutorialSubcategoryRepo',
                type: 'tutorial' as const,
                subcategory: 'programming',
                description: 'Test programming tutorial category'
            };

            const createdCategory = await categoryRepository.create(categoryData);
            expect(createdCategory.subcategory).toBe('programming');
        });
    });

    describe('findById', () => {
        it('should find an existing category', async () => {
            const categoryData = createSampleCategory('3');
            await categoryRepository.create(categoryData);

            const foundCategory = await categoryRepository.findById(categoryData.id);
            expect(foundCategory).not.toBeNull();
            expect(foundCategory!.id).toBe(categoryData.id);
            expect(foundCategory!.name).toBe(categoryData.name);
        });

        it('should return null for non-existent category', async () => {
            const foundCategory = await categoryRepository.findById('non-existent');
            expect(foundCategory).toBeNull();
        });
    });

    describe('findAll', () => {
        it('should return all categories ordered by type and name', async () => {
            const category1 = { id: 'test-findall-z-repo', name: 'ZTestCategoryRepo', type: 'custom' as const, description: 'Z test category' };
            const category2 = { id: 'test-findall-a-repo', name: 'ATestCategoryRepo', type: 'todo' as const, description: 'A test category' };

            await categoryRepository.create(category1);
            await categoryRepository.create(category2);

            const allCategories = await categoryRepository.findAll();
            // Should include default categories plus our custom ones
            expect(allCategories.length).toBeGreaterThanOrEqual(2);

            const customCategories = allCategories.filter(c => c.id.startsWith('test-findall-') && c.id.endsWith('-repo'));
            expect(customCategories).toHaveLength(2);
        });
    });

    describe('findByType', () => {
        it('should find categories by type', async () => {
            const todoCategory = { id: 'test-findtype-todo-repo', name: 'TestTodoCategoryRepo', type: 'todo' as const, description: 'Test todo category' };
            const customCategory = { id: 'test-findtype-custom-repo', name: 'TestCustomCategoryRepo', type: 'custom' as const, description: 'Test custom category' };

            await categoryRepository.create(todoCategory);
            await categoryRepository.create(customCategory);

            const todoCategories = await categoryRepository.findByType('todo');
            const customCategories = await categoryRepository.findByType('custom');

            expect(todoCategories.some(c => c.id === 'test-findtype-todo-repo')).toBe(true);
            expect(customCategories.some(c => c.id === 'test-findtype-custom-repo')).toBe(true);
        });
    });

    describe('existsByName', () => {
        it('should return true for existing category name', async () => {
            const categoryData = createSampleCategory('6');
            await categoryRepository.create(categoryData);

            const exists = await categoryRepository.existsByName(categoryData.name);
            expect(exists).toBe(true);
        });

        it('should return false for non-existent category name', async () => {
            const exists = await categoryRepository.existsByName('Non-existent Category');
            expect(exists).toBe(false);
        });
    });

    describe('assignCategoryToPost', () => {
        it('should assign category to post', async () => {
            await postRepository.create(createSamplePost('post-1'));
            const categoryData = createSampleCategory('7');
            await categoryRepository.create(categoryData);

            const assignment = await categoryRepository.assignCategoryToPost(
                'post-1',
                categoryData.id,
                0.9,
                true
            );

            expect(assignment.postId).toBe('post-1');
            expect(assignment.categoryId).toBe(categoryData.id);
            expect(assignment.confidence).toBe(0.9);
            expect(assignment.isManual).toBe(true);
        });

        it('should replace existing assignment', async () => {
            await postRepository.create(createSamplePost('post-1'));
            const categoryData = createSampleCategory('8');
            await categoryRepository.create(categoryData);

            // First assignment
            await categoryRepository.assignCategoryToPost('post-1', categoryData.id, 0.8, false);

            // Second assignment should replace the first
            const assignment = await categoryRepository.assignCategoryToPost('post-1', categoryData.id, 0.9, true);

            expect(assignment.confidence).toBe(0.9);
            expect(assignment.isManual).toBe(true);
        });
    });

    describe('removeCategoryFromPost', () => {
        it('should remove category assignment from post', async () => {
            await postRepository.create(createSamplePost('post-1'));
            const categoryData = createSampleCategory('9');
            await categoryRepository.create(categoryData);

            await categoryRepository.assignCategoryToPost('post-1', categoryData.id);

            const removed = await categoryRepository.removeCategoryFromPost('post-1', categoryData.id);
            expect(removed).toBe(true);

            const categories = await categoryRepository.getCategoriesForPost('post-1');
            expect(categories).toHaveLength(0);
        });

        it('should return false for non-existent assignment', async () => {
            const removed = await categoryRepository.removeCategoryFromPost('post-1', 'non-existent');
            expect(removed).toBe(false);
        });
    });

    describe('getCategoriesForPost', () => {
        it('should return categories assigned to post', async () => {
            await postRepository.create(createSamplePost('post-1'));
            const category1 = { ...createSampleCategory('10'), id: 'cat-10' };
            const category2 = { ...createSampleCategory('11'), id: 'cat-11' };

            await categoryRepository.create(category1);
            await categoryRepository.create(category2);

            await categoryRepository.assignCategoryToPost('post-1', category1.id, 0.9, true);
            await categoryRepository.assignCategoryToPost('post-1', category2.id, 0.7, false);

            const categories = await categoryRepository.getCategoriesForPost('post-1');
            expect(categories).toHaveLength(2);
            expect(categories[0].confidence).toBe(0.9); // Ordered by confidence DESC
            expect(categories[0].isManual).toBe(true);
        });
    });

    describe('getPostsInCategory', () => {
        it('should return posts assigned to category', async () => {
            await postRepository.create(createSamplePost('post-1'));
            await postRepository.create(createSamplePost('post-2'));
            const categoryData = createSampleCategory('12');
            await categoryRepository.create(categoryData);

            await categoryRepository.assignCategoryToPost('post-1', categoryData.id);
            await categoryRepository.assignCategoryToPost('post-2', categoryData.id);

            const posts = await categoryRepository.getPostsInCategory(categoryData.id);
            expect(posts).toHaveLength(2);
            expect(posts).toContain('post-1');
            expect(posts).toContain('post-2');
        });
    });

    describe('getCategoryStats', () => {
        it('should return category usage statistics', async () => {
            await postRepository.create(createSamplePost('post-1'));
            await postRepository.create(createSamplePost('post-2'));
            const categoryData = createSampleCategory('13');
            await categoryRepository.create(categoryData);

            await categoryRepository.assignCategoryToPost('post-1', categoryData.id);
            await categoryRepository.assignCategoryToPost('post-2', categoryData.id);

            const stats = await categoryRepository.getCategoryStats();
            const testCategoryStats = stats.find(s => s.categoryId === categoryData.id);

            expect(testCategoryStats).toBeDefined();
            expect(testCategoryStats!.postCount).toBe(2);
        });
    });

    describe('update', () => {
        it('should update an existing category', async () => {
            const categoryData = createSampleCategory('14');
            await categoryRepository.create(categoryData);

            const updates = { name: 'Updated Category', description: 'Updated description' };
            const updatedCategory = await categoryRepository.update(categoryData.id, updates);

            expect(updatedCategory).not.toBeNull();
            expect(updatedCategory!.name).toBe(updates.name);
            expect(updatedCategory!.description).toBe(updates.description);
            expect(updatedCategory!.type).toBe(categoryData.type); // Unchanged
        });

        it('should return null for non-existent category', async () => {
            const updatedCategory = await categoryRepository.update('non-existent', { name: 'New Name' });
            expect(updatedCategory).toBeNull();
        });
    });

    describe('delete', () => {
        it('should delete an existing category', async () => {
            const categoryData = createSampleCategory('15');
            await categoryRepository.create(categoryData);

            const deleted = await categoryRepository.delete(categoryData.id);
            expect(deleted).toBe(true);

            const foundCategory = await categoryRepository.findById(categoryData.id);
            expect(foundCategory).toBeNull();
        });

        it('should return false for non-existent category', async () => {
            const deleted = await categoryRepository.delete('non-existent');
            expect(deleted).toBe(false);
        });
    });
});