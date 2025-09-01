import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { PostRepository, PostWithMetadata } from '../PostRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';

describe('PostRepository', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let postRepository: PostRepository;

  beforeAll(async () => {
    // Use in-memory database for testing
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    postRepository = new PostRepository(db);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up posts table before each test
    await db.exec('DELETE FROM posts');
  });

  const createSamplePost = (): Omit<PostWithMetadata, 'createdAt' | 'updatedAt'> => ({
    id: 'test-post-1',
    title: 'Test Post',
    content: 'This is a test post content',
    author: 'testuser',
    publishDate: new Date('2024-01-01'),
    saveDate: new Date('2024-01-02'),
    sourceUrl: 'https://example.com/post/1',
    images: ['https://example.com/image1.jpg'],
    tags: ['test', 'sample']
  });

  describe('create', () => {
    it('should create a new post', async () => {
      const postData = createSamplePost();
      const createdPost = await postRepository.create(postData);

      expect(createdPost.id).toBe(postData.id);
      expect(createdPost.title).toBe(postData.title);
      expect(createdPost.content).toBe(postData.content);
      expect(createdPost.author).toBe(postData.author);
      expect(createdPost.createdAt).toBeInstanceOf(Date);
      expect(createdPost.updatedAt).toBeInstanceOf(Date);
    });

    it('should handle posts with no images or tags', async () => {
      const postData = {
        ...createSamplePost(),
        id: 'test-post-2',
        images: undefined,
        tags: undefined
      };
      
      const createdPost = await postRepository.create(postData);
      expect(createdPost.images).toBeUndefined();
      expect(createdPost.tags).toBeUndefined();
    });
  });

  describe('findById', () => {
    it('should find an existing post', async () => {
      const postData = createSamplePost();
      await postRepository.create(postData);

      const foundPost = await postRepository.findById(postData.id);
      expect(foundPost).not.toBeNull();
      expect(foundPost!.id).toBe(postData.id);
      expect(foundPost!.title).toBe(postData.title);
    });

    it('should return null for non-existent post', async () => {
      const foundPost = await postRepository.findById('non-existent');
      expect(foundPost).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all posts ordered by save date', async () => {
      const post1 = { ...createSamplePost(), id: 'post-1', saveDate: new Date('2024-01-01') };
      const post2 = { ...createSamplePost(), id: 'post-2', saveDate: new Date('2024-01-02') };
      
      await postRepository.create(post1);
      await postRepository.create(post2);

      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(2);
      expect(allPosts[0].id).toBe('post-2'); // More recent first
      expect(allPosts[1].id).toBe('post-1');
    });

    it('should return empty array when no posts exist', async () => {
      const allPosts = await postRepository.findAll();
      expect(allPosts).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('should update an existing post', async () => {
      const postData = createSamplePost();
      await postRepository.create(postData);

      const updates = { title: 'Updated Title', content: 'Updated content' };
      const updatedPost = await postRepository.update(postData.id, updates);

      expect(updatedPost).not.toBeNull();
      expect(updatedPost!.title).toBe(updates.title);
      expect(updatedPost!.content).toBe(updates.content);
      expect(updatedPost!.author).toBe(postData.author); // Unchanged
    });

    it('should return null for non-existent post', async () => {
      const updatedPost = await postRepository.update('non-existent', { title: 'New Title' });
      expect(updatedPost).toBeNull();
    });
  });

  describe('delete', () => {
    it('should delete an existing post', async () => {
      const postData = createSamplePost();
      await postRepository.create(postData);

      const deleted = await postRepository.delete(postData.id);
      expect(deleted).toBe(true);

      const foundPost = await postRepository.findById(postData.id);
      expect(foundPost).toBeNull();
    });

    it('should return false for non-existent post', async () => {
      const deleted = await postRepository.delete('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      const posts = [
        { ...createSamplePost(), id: 'post-1', title: 'Cooking Recipe', author: 'chef', saveDate: new Date('2024-01-01') },
        { ...createSamplePost(), id: 'post-2', title: 'Programming Tutorial', author: 'developer', saveDate: new Date('2024-01-02') },
        { ...createSamplePost(), id: 'post-3', title: 'Cooking Tips', author: 'chef', saveDate: new Date('2024-01-03') }
      ];

      for (const post of posts) {
        await postRepository.create(post);
      }
    });

    it('should search by query in title', async () => {
      const results = await postRepository.search({ query: 'cooking' });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.title.toLowerCase().includes('cooking'))).toBe(true);
    });

    it('should search by author', async () => {
      const results = await postRepository.search({ author: 'chef' });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.author === 'chef')).toBe(true);
    });

    it('should search by date range', async () => {
      const results = await postRepository.search({
        startDate: new Date('2024-01-02'),
        endDate: new Date('2024-01-03')
      });
      expect(results).toHaveLength(2);
    });

    it('should limit results', async () => {
      const results = await postRepository.search({ limit: 2 });
      expect(results).toHaveLength(2);
    });
  });

  describe('exists', () => {
    it('should return true for existing post', async () => {
      const postData = createSamplePost();
      await postRepository.create(postData);

      const exists = await postRepository.exists(postData.id);
      expect(exists).toBe(true);
    });

    it('should return false for non-existent post', async () => {
      const exists = await postRepository.exists('non-existent');
      expect(exists).toBe(false);
    });
  });

  describe('count', () => {
    it('should return correct count of posts', async () => {
      expect(await postRepository.count()).toBe(0);

      await postRepository.create(createSamplePost());
      expect(await postRepository.count()).toBe(1);

      await postRepository.create({ ...createSamplePost(), id: 'post-2' });
      expect(await postRepository.count()).toBe(2);
    });
  });
});