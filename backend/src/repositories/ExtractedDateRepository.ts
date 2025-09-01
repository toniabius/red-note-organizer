import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { ExtractedDate, DateType } from '../../../shared/src/types/DateExtraction';

export interface ExtractedDateRecord extends ExtractedDate {
  id: number;
  postId: string;
  createdAt: Date;
}

export class ExtractedDateRepository {
  private db: Database<sqlite3.Database, sqlite3.Statement>;

  constructor(db: Database<sqlite3.Database, sqlite3.Statement>) {
    this.db = db;
  }

  /**
   * Create a new extracted date record
   */
  async create(postId: string, extractedDate: ExtractedDate): Promise<ExtractedDateRecord> {
    const now = new Date().toISOString();
    
    const result = await this.db.run(
      `INSERT INTO extracted_dates (post_id, extracted_date, confidence, context, date_type) 
       VALUES (?, ?, ?, ?, ?)`,
      [
        postId,
        extractedDate.date.toISOString(),
        extractedDate.confidence,
        extractedDate.context,
        extractedDate.type
      ]
    );

    return {
      id: result.lastID!,
      postId,
      ...extractedDate,
      createdAt: new Date(now)
    };
  }

  /**
   * Create multiple extracted dates for a post
   */
  async createMany(postId: string, extractedDates: ExtractedDate[]): Promise<ExtractedDateRecord[]> {
    const results: ExtractedDateRecord[] = [];
    
    for (const extractedDate of extractedDates) {
      const record = await this.create(postId, extractedDate);
      results.push(record);
    }
    
    return results;
  }

  /**
   * Find extracted dates by post ID
   */
  async findByPostId(postId: string): Promise<ExtractedDateRecord[]> {
    const rows = await this.db.all(
      'SELECT * FROM extracted_dates WHERE post_id = ? ORDER BY extracted_date ASC',
      [postId]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Find extracted dates by date type
   */
  async findByType(type: DateType): Promise<ExtractedDateRecord[]> {
    const rows = await this.db.all(
      'SELECT * FROM extracted_dates WHERE date_type = ? ORDER BY extracted_date ASC',
      [type]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Find extracted dates by date range
   */
  async findByDateRange(startDate: Date, endDate: Date): Promise<ExtractedDateRecord[]> {
    const rows = await this.db.all(
      'SELECT * FROM extracted_dates WHERE extracted_date BETWEEN ? AND ? ORDER BY extracted_date ASC',
      [startDate.toISOString(), endDate.toISOString()]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Find extracted dates with minimum confidence
   */
  async findByMinConfidence(minConfidence: number): Promise<ExtractedDateRecord[]> {
    const rows = await this.db.all(
      'SELECT * FROM extracted_dates WHERE confidence >= ? ORDER BY confidence DESC, extracted_date ASC',
      [minConfidence]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Get the most confident deadline for a post
   */
  async getBestDeadlineForPost(postId: string): Promise<ExtractedDateRecord | null> {
    const row = await this.db.get(
      `SELECT * FROM extracted_dates 
       WHERE post_id = ? AND date_type = 'deadline' 
       ORDER BY confidence DESC, extracted_date ASC 
       LIMIT 1`,
      [postId]
    );
    return row ? this.mapRowToEntity(row) : null;
  }

  /**
   * Update extracted date
   */
  async update(id: number, updates: Partial<ExtractedDate>): Promise<ExtractedDateRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = { ...existing, ...updates };

    await this.db.run(
      `UPDATE extracted_dates SET 
        extracted_date = ?, confidence = ?, context = ?, date_type = ?
       WHERE id = ?`,
      [
        updated.date.toISOString(),
        updated.confidence,
        updated.context,
        updated.type,
        id
      ]
    );

    return updated;
  }

  /**
   * Delete extracted date by ID
   */
  async delete(id: number): Promise<boolean> {
    const result = await this.db.run(
      'DELETE FROM extracted_dates WHERE id = ?',
      [id]
    );
    return (result.changes ?? 0) > 0;
  }

  /**
   * Delete all extracted dates for a post
   */
  async deleteByPostId(postId: string): Promise<number> {
    const result = await this.db.run(
      'DELETE FROM extracted_dates WHERE post_id = ?',
      [postId]
    );
    return result.changes ?? 0;
  }

  /**
   * Find extracted date by ID
   */
  async findById(id: number): Promise<ExtractedDateRecord | null> {
    const row = await this.db.get(
      'SELECT * FROM extracted_dates WHERE id = ?',
      [id]
    );
    return row ? this.mapRowToEntity(row) : null;
  }

  /**
   * Get all extracted dates
   */
  async findAll(): Promise<ExtractedDateRecord[]> {
    const rows = await this.db.all(
      'SELECT * FROM extracted_dates ORDER BY extracted_date ASC'
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Get extracted date statistics
   */
  async getStats(): Promise<{
    total: number;
    byType: Record<DateType, number>;
    averageConfidence: number;
  }> {
    const totalRow = await this.db.get('SELECT COUNT(*) as count FROM extracted_dates');
    const avgConfidenceRow = await this.db.get('SELECT AVG(confidence) as avg FROM extracted_dates');
    
    const typeRows = await this.db.all(
      'SELECT date_type, COUNT(*) as count FROM extracted_dates GROUP BY date_type'
    );

    const byType: Record<DateType, number> = {
      deadline: 0,
      event: 0,
      reminder: 0
    };

    typeRows.forEach(row => {
      byType[row.date_type as DateType] = row.count;
    });

    return {
      total: totalRow?.count || 0,
      byType,
      averageConfidence: avgConfidenceRow?.avg || 0
    };
  }

  private mapRowToEntity(row: any): ExtractedDateRecord {
    return {
      id: row.id,
      postId: row.post_id,
      date: new Date(row.extracted_date),
      confidence: row.confidence,
      context: row.context,
      type: row.date_type as DateType,
      createdAt: new Date(row.created_at)
    };
  }
}