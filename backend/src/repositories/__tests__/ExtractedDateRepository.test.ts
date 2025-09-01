import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { ExtractedDateRepository, ExtractedDateRecord } from '../ExtractedDateRepository';
import { PostRepository } from '../PostRepository';
import { initializeDatabase, getDatabase, closeDatabase } from '../../database';
import { ExtractedDate, DateType } from '../../../../shared/src/types/DateExtraction';

describe('ExtractedDateRepository', () => {
  let db: Database<sqlite3.Database, sqlite3.Statement>;
  let extractedDateRepository: ExtractedDateRepository;
  let postRepository: PostRepository;

  beforeAll(async () => {
    await closeDatabase();
    process.env.DB_PATH = ':memory:';
    await initializeDatabase();
    db = await getDatabase();
    extractedDateRepository = new ExtractedDateRepository(db);
    postRepository = new PostRepository(db);
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await db.exec('DELETE FROM extracted_dates');
    await db.exec('DELETE FROM posts');
  });

  const createSamplePost = (id: string) => ({
    id,
    title: `Test Post ${id}`,
    content: 'Test content with dates',
    author: 'testuser',
    publishDate: new Date('2024-01-01'),
    saveDate: new Date('2024-01-02'),
    sourceUrl: `https://example.com/post/${id}`,
    images: undefined,
    tags: undefined
  });

  const createSampleExtractedDate = (dateType: DateType = 'deadline'): ExtractedDate => ({
    date: new Date('2024-02-15'),
    confidence: 0.85,
    context: 'Complete project by February 15th',
    type: dateType
  });

  describe('create', () => {
    it('should create a new extracted date', async () => {
      await postRepository.create(createSamplePost('post-1'));
      const dateData = createSampleExtractedDate();
      
      const createdDate = await extractedDateRepository.create('post-1', dateData);
      
      expect(createdDate.id).toBeDefined();
      expect(createdDate.postId).toBe('post-1');
      expect(createdDate.date).toEqual(dateData.date);
      expect(createdDate.confidence).toBe(dateData.confidence);
      expect(createdDate.context).toBe(dateData.context);
      expect(createdDate.type).toBe(dateData.type);
      expect(createdDate.createdAt).toBeInstanceOf(Date);
    });

    it('should create extracted date with different types', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const deadlineDate = await extractedDateRepository.create('post-1', createSampleExtractedDate('deadline'));
      const eventDate = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate('event'),
        date: new Date('2024-03-01'),
        context: 'Meeting on March 1st'
      });
      
      expect(deadlineDate.type).toBe('deadline');
      expect(eventDate.type).toBe('event');
    });
  });

  describe('createMany', () => {
    it('should create multiple extracted dates for a post', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const dates = [
        createSampleExtractedDate('deadline'),
        createSampleExtractedDate('event'),
        createSampleExtractedDate('reminder')
      ];
      
      const createdDates = await extractedDateRepository.createMany('post-1', dates);
      
      expect(createdDates).toHaveLength(3);
      expect(createdDates[0].type).toBe('deadline');
      expect(createdDates[1].type).toBe('event');
      expect(createdDates[2].type).toBe('reminder');
    });
  });

  describe('findByPostId', () => {
    it('should find all extracted dates for a post', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const date1 = await extractedDateRepository.create('post-1', createSampleExtractedDate('deadline'));
      const date2 = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate('event'),
        date: new Date('2024-03-01')
      });
      
      const dates = await extractedDateRepository.findByPostId('post-1');
      
      expect(dates).toHaveLength(2);
      expect(dates.map(d => d.id)).toContain(date1.id);
      expect(dates.map(d => d.id)).toContain(date2.id);
    });

    it('should return empty array for post with no extracted dates', async () => {
      const dates = await extractedDateRepository.findByPostId('non-existent');
      expect(dates).toHaveLength(0);
    });
  });

  describe('findByDateRange', () => {
    it('should find extracted dates within date range', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      
      const date1 = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate(),
        date: new Date('2024-02-10')
      });
      
      const date2 = await extractedDateRepository.create('post-2', {
        ...createSampleExtractedDate(),
        date: new Date('2024-02-20')
      });
      
      const date3 = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate(),
        date: new Date('2024-03-10')
      });
      
      const datesInRange = await extractedDateRepository.findByDateRange(
        new Date('2024-02-01'),
        new Date('2024-02-28')
      );
      
      expect(datesInRange).toHaveLength(2);
      expect(datesInRange.map(d => d.id)).toContain(date1.id);
      expect(datesInRange.map(d => d.id)).toContain(date2.id);
      expect(datesInRange.map(d => d.id)).not.toContain(date3.id);
    });
  });

  describe('findByType', () => {
    it('should find extracted dates by type', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const deadline = await extractedDateRepository.create('post-1', createSampleExtractedDate('deadline'));
      const event = await extractedDateRepository.create('post-1', createSampleExtractedDate('event'));
      const reminder = await extractedDateRepository.create('post-1', createSampleExtractedDate('reminder'));
      
      const deadlines = await extractedDateRepository.findByType('deadline');
      const events = await extractedDateRepository.findByType('event');
      
      expect(deadlines).toHaveLength(1);
      expect(deadlines[0].id).toBe(deadline.id);
      expect(events).toHaveLength(1);
      expect(events[0].id).toBe(event.id);
    });
  });

  describe('findByMinConfidence', () => {
    it('should find dates with minimum confidence', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const highConfidence = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate(),
        confidence: 0.9
      });
      
      const lowConfidence = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate(),
        confidence: 0.5
      });
      
      const results = await extractedDateRepository.findByMinConfidence(0.8);
      
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe(highConfidence.id);
    });
  });

  describe('getBestDeadlineForPost', () => {
    it('should return the most confident deadline for a post', async () => {
      await postRepository.create(createSamplePost('post-1'));
      
      const lowConfidenceDeadline = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate('deadline'),
        confidence: 0.6
      });
      
      const highConfidenceDeadline = await extractedDateRepository.create('post-1', {
        ...createSampleExtractedDate('deadline'),
        confidence: 0.9
      });
      
      const event = await extractedDateRepository.create('post-1', createSampleExtractedDate('event'));
      
      const bestDeadline = await extractedDateRepository.getBestDeadlineForPost('post-1');
      
      expect(bestDeadline).not.toBeNull();
      expect(bestDeadline!.id).toBe(highConfidenceDeadline.id);
    });

    it('should return null if no deadlines exist', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await extractedDateRepository.create('post-1', createSampleExtractedDate('event'));
      
      const bestDeadline = await extractedDateRepository.getBestDeadlineForPost('post-1');
      
      expect(bestDeadline).toBeNull();
    });
  });

  describe('update', () => {
    it('should update an extracted date', async () => {
      await postRepository.create(createSamplePost('post-1'));
      const date = await extractedDateRepository.create('post-1', createSampleExtractedDate());
      
      const updates = {
        confidence: 0.95,
        context: 'Updated context',
        type: 'event' as DateType
      };
      
      const updatedDate = await extractedDateRepository.update(date.id, updates);
      
      expect(updatedDate).not.toBeNull();
      expect(updatedDate!.confidence).toBe(0.95);
      expect(updatedDate!.context).toBe('Updated context');
      expect(updatedDate!.type).toBe('event');
      expect(updatedDate!.postId).toBe(date.postId); // Unchanged
    });

    it('should return null for non-existent date', async () => {
      const updatedDate = await extractedDateRepository.update(999, { confidence: 0.9 });
      expect(updatedDate).toBeNull();
    });
  });

  describe('delete', () => {
    it('should delete an extracted date', async () => {
      await postRepository.create(createSamplePost('post-1'));
      const date = await extractedDateRepository.create('post-1', createSampleExtractedDate());
      
      const deleted = await extractedDateRepository.delete(date.id);
      expect(deleted).toBe(true);
      
      const dates = await extractedDateRepository.findByPostId('post-1');
      expect(dates).toHaveLength(0);
    });

    it('should return false for non-existent date', async () => {
      const deleted = await extractedDateRepository.delete(999);
      expect(deleted).toBe(false);
    });
  });

  describe('deleteByPostId', () => {
    it('should delete all extracted dates for a post', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      
      await extractedDateRepository.create('post-1', createSampleExtractedDate());
      await extractedDateRepository.create('post-1', createSampleExtractedDate());
      await extractedDateRepository.create('post-2', createSampleExtractedDate());
      
      const deletedCount = await extractedDateRepository.deleteByPostId('post-1');
      expect(deletedCount).toBe(2);
      
      const post1Dates = await extractedDateRepository.findByPostId('post-1');
      const post2Dates = await extractedDateRepository.findByPostId('post-2');
      
      expect(post1Dates).toHaveLength(0);
      expect(post2Dates).toHaveLength(1);
    });
  });

  describe('getStats', () => {
    it('should return statistics about extracted dates', async () => {
      await postRepository.create(createSamplePost('post-1'));
      await postRepository.create(createSamplePost('post-2'));
      
      await extractedDateRepository.create('post-1', createSampleExtractedDate('deadline'));
      await extractedDateRepository.create('post-1', createSampleExtractedDate('event'));
      await extractedDateRepository.create('post-2', createSampleExtractedDate('reminder'));
      
      const stats = await extractedDateRepository.getStats();
      
      expect(stats.total).toBe(3);
      expect(stats.byType.deadline).toBe(1);
      expect(stats.byType.event).toBe(1);
      expect(stats.byType.reminder).toBe(1);
      expect(stats.averageConfidence).toBeCloseTo(0.85, 2);
    });

    it('should handle empty database', async () => {
      const stats = await extractedDateRepository.getStats();
      
      expect(stats.total).toBe(0);
      expect(stats.byType.deadline).toBe(0);
      expect(stats.byType.event).toBe(0);
      expect(stats.byType.reminder).toBe(0);
      expect(stats.averageConfidence).toBe(0);
    });
  });
});