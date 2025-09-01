import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { BaseRepository } from './BaseRepository';
import { RedNotePost } from '../../../shared/src/types/RedNotePost';

export interface PostWithMetadata extends RedNotePost {
  createdAt: Date;
  updatedAt: Date;
}

export interface PostSearchOptions {
  query?: string;
  startDate?: Date;
  endDate?: Date;
  author?: string;
  limit?: number;
  offset?: number;
}

export class PostRepository extends BaseRepository<PostWithMetadata> {
  constructor(db: Database<sqlite3.Database, sqlite3.Statement>) {
    super(db, 'posts');
  }

  async findById(id: string): Promise<PostWithMetadata | null> {
    const row = await this.db.get(
      'SELECT * FROM posts WHERE id = ?',
      [id]
    );
    return row ? this.mapRowToEntity(row) : null;
  }

  async findAll(): Promise<PostWithMetadata[]> {
    const rows = await this.db.all('SELECT * FROM posts ORDER BY save_date DESC');
    return rows.map(row => this.mapRowToEntity(row));
  }

  async create(post: Omit<PostWithMetadata, 'createdAt' | 'updatedAt'>): Promise<PostWithMetadata> {
    const now = new Date();
    const row = this.mapEntityToRow({ ...post, createdAt: now, updatedAt: now });
    
    await this.db.run(
      `INSERT INTO posts (
        id, title, content, author, publish_date, save_date, 
        source_url, images, tags, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id, row.title, row.content, row.author, row.publish_date,
        row.save_date, row.source_url, row.images, row.tags,
        row.created_at, row.updated_at
      ]
    );

    return this.mapRowToEntity({ ...row, created_at: now.toISOString(), updated_at: now.toISOString() });
  }

  async update(id: string, updates: Partial<PostWithMetadata>): Promise<PostWithMetadata | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updatedPost = { ...existing, ...updates, updatedAt: new Date() };
    const row = this.mapEntityToRow(updatedPost);

    await this.db.run(
      `UPDATE posts SET 
        title = ?, content = ?, author = ?, publish_date = ?, 
        save_date = ?, source_url = ?, images = ?, tags = ?, updated_at = ?
      WHERE id = ?`,
      [
        row.title, row.content, row.author, row.publish_date,
        row.save_date, row.source_url, row.images, row.tags,
        row.updated_at, id
      ]
    );

    return updatedPost;
  }

  /**
   * Search posts with various filters
   */
  async search(options: PostSearchOptions): Promise<PostWithMetadata[]> {
    let query = 'SELECT * FROM posts WHERE 1=1';
    const params: any[] = [];

    if (options.query) {
      query += ' AND (title LIKE ? OR content LIKE ? OR author LIKE ?)';
      const searchTerm = `%${options.query}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (options.startDate) {
      query += ' AND save_date >= ?';
      params.push(options.startDate.toISOString());
    }

    if (options.endDate) {
      query += ' AND save_date <= ?';
      params.push(options.endDate.toISOString());
    }

    if (options.author) {
      query += ' AND author = ?';
      params.push(options.author);
    }

    query += ' ORDER BY save_date DESC';

    if (options.limit) {
      query += ' LIMIT ?';
      params.push(options.limit);
    }

    if (options.offset) {
      query += ' OFFSET ?';
      params.push(options.offset);
    }

    const rows = await this.db.all(query, params);
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Get posts by date range
   */
  async findByDateRange(startDate: Date, endDate: Date): Promise<PostWithMetadata[]> {
    const rows = await this.db.all(
      'SELECT * FROM posts WHERE save_date BETWEEN ? AND ? ORDER BY save_date DESC',
      [startDate.toISOString(), endDate.toISOString()]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Get posts by author
   */
  async findByAuthor(author: string): Promise<PostWithMetadata[]> {
    const rows = await this.db.all(
      'SELECT * FROM posts WHERE author = ? ORDER BY save_date DESC',
      [author]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Check if post exists
   */
  async exists(id: string): Promise<boolean> {
    const row = await this.db.get('SELECT 1 FROM posts WHERE id = ?', [id]);
    return !!row;
  }

  /**
   * Get total count of posts
   */
  async count(): Promise<number> {
    const row = await this.db.get('SELECT COUNT(*) as count FROM posts');
    return row?.count || 0;
  }

  protected mapRowToEntity(row: any): PostWithMetadata {
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      author: row.author,
      publishDate: new Date(row.publish_date),
      saveDate: new Date(row.save_date),
      sourceUrl: row.source_url,
      images: row.images ? JSON.parse(row.images) : undefined,
      tags: row.tags ? JSON.parse(row.tags) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  protected mapEntityToRow(entity: PostWithMetadata): any {
    return {
      id: entity.id,
      title: entity.title,
      content: entity.content,
      author: entity.author,
      publish_date: entity.publishDate.toISOString(),
      save_date: entity.saveDate.toISOString(),
      source_url: entity.sourceUrl,
      images: entity.images ? JSON.stringify(entity.images) : null,
      tags: entity.tags ? JSON.stringify(entity.tags) : null,
      created_at: entity.createdAt.toISOString(),
      updated_at: entity.updatedAt.toISOString()
    };
  }
}