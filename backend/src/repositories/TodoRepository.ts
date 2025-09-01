import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { BaseRepository } from './BaseRepository';

export interface TodoItem {
  postId: string;
  isCompleted: boolean;
  completedAt?: Date;
  deadline?: Date;
  priority: number;
  customNotes?: string;
}

export interface TodoSearchOptions {
  isCompleted?: boolean;
  hasDeadline?: boolean;
  overdue?: boolean;
  priority?: number;
  limit?: number;
  offset?: number;
}

export class TodoRepository {
  private db: Database<sqlite3.Database, sqlite3.Statement>;

  constructor(db: Database<sqlite3.Database, sqlite3.Statement>) {
    this.db = db;
  }

  /**
   * Create a new todo item
   */
  async create(todo: Omit<TodoItem, 'isCompleted'>): Promise<TodoItem> {
    await this.db.run(
      `INSERT INTO todo_items (post_id, deadline, priority, custom_notes) 
       VALUES (?, ?, ?, ?)`,
      [
        todo.postId,
        todo.deadline?.toISOString(),
        todo.priority,
        todo.customNotes
      ]
    );

    return {
      ...todo,
      isCompleted: false
    };
  }

  /**
   * Find todo item by post ID
   */
  async findByPostId(postId: string): Promise<TodoItem | null> {
    const row = await this.db.get(
      'SELECT * FROM todo_items WHERE post_id = ?',
      [postId]
    );
    return row ? this.mapRowToEntity(row) : null;
  }

  /**
   * Get all todo items
   */
  async findAll(): Promise<TodoItem[]> {
    const rows = await this.db.all(
      'SELECT * FROM todo_items ORDER BY priority DESC, deadline ASC'
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Update todo item
   */
  async update(postId: string, updates: Partial<TodoItem>): Promise<TodoItem | null> {
    const existing = await this.findByPostId(postId);
    if (!existing) return null;

    const updated = { ...existing, ...updates };

    await this.db.run(
      `UPDATE todo_items SET 
        is_completed = ?, completed_at = ?, deadline = ?, 
        priority = ?, custom_notes = ?
       WHERE post_id = ?`,
      [
        updated.isCompleted,
        updated.completedAt?.toISOString(),
        updated.deadline?.toISOString(),
        updated.priority,
        updated.customNotes,
        postId
      ]
    );

    return updated;
  }

  /**
   * Mark todo as completed
   */
  async markCompleted(postId: string): Promise<TodoItem | null> {
    return this.update(postId, {
      isCompleted: true,
      completedAt: new Date()
    });
  }

  /**
   * Mark todo as incomplete
   */
  async markIncomplete(postId: string): Promise<TodoItem | null> {
    return this.update(postId, {
      isCompleted: false,
      completedAt: undefined
    });
  }

  /**
   * Delete todo item
   */
  async delete(postId: string): Promise<boolean> {
    const result = await this.db.run(
      'DELETE FROM todo_items WHERE post_id = ?',
      [postId]
    );
    return (result.changes ?? 0) > 0;
  }

  /**
   * Search todos with filters
   */
  async search(options: TodoSearchOptions): Promise<TodoItem[]> {
    let query = 'SELECT * FROM todo_items WHERE 1=1';
    const params: any[] = [];

    if (options.isCompleted !== undefined) {
      query += ' AND is_completed = ?';
      params.push(options.isCompleted);
    }

    if (options.hasDeadline !== undefined) {
      if (options.hasDeadline) {
        query += ' AND deadline IS NOT NULL';
      } else {
        query += ' AND deadline IS NULL';
      }
    }

    if (options.overdue) {
      query += ' AND deadline < ? AND is_completed = 0';
      params.push(new Date().toISOString());
    }

    if (options.priority !== undefined) {
      query += ' AND priority = ?';
      params.push(options.priority);
    }

    query += ' ORDER BY priority DESC, deadline ASC';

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
   * Get completed todos
   */
  async getCompleted(): Promise<TodoItem[]> {
    return this.search({ isCompleted: true });
  }

  /**
   * Get pending todos
   */
  async getPending(): Promise<TodoItem[]> {
    return this.search({ isCompleted: false });
  }

  /**
   * Get overdue todos
   */
  async getOverdue(): Promise<TodoItem[]> {
    return this.search({ overdue: true });
  }

  /**
   * Get todos by priority
   */
  async getByPriority(priority: number): Promise<TodoItem[]> {
    return this.search({ priority });
  }

  /**
   * Get todos with upcoming deadlines (within specified days)
   */
  async getUpcoming(days: number = 7): Promise<TodoItem[]> {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    const rows = await this.db.all(
      `SELECT * FROM todo_items 
       WHERE deadline BETWEEN ? AND ? AND is_completed = 0
       ORDER BY deadline ASC`,
      [new Date().toISOString(), futureDate.toISOString()]
    );

    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Get todo statistics
   */
  async getStats(): Promise<{
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    withDeadlines: number;
  }> {
    const totalRow = await this.db.get('SELECT COUNT(*) as count FROM todo_items');
    const completedRow = await this.db.get('SELECT COUNT(*) as count FROM todo_items WHERE is_completed = 1');
    const pendingRow = await this.db.get('SELECT COUNT(*) as count FROM todo_items WHERE is_completed = 0');
    const overdueRow = await this.db.get(
      'SELECT COUNT(*) as count FROM todo_items WHERE deadline < ? AND is_completed = 0',
      [new Date().toISOString()]
    );
    const withDeadlinesRow = await this.db.get('SELECT COUNT(*) as count FROM todo_items WHERE deadline IS NOT NULL');

    return {
      total: totalRow?.count || 0,
      completed: completedRow?.count || 0,
      pending: pendingRow?.count || 0,
      overdue: overdueRow?.count || 0,
      withDeadlines: withDeadlinesRow?.count || 0
    };
  }

  /**
   * Check if todo exists
   */
  async exists(postId: string): Promise<boolean> {
    const row = await this.db.get('SELECT 1 FROM todo_items WHERE post_id = ?', [postId]);
    return !!row;
  }

  private mapRowToEntity(row: any): TodoItem {
    return {
      postId: row.post_id,
      isCompleted: Boolean(row.is_completed),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      deadline: row.deadline ? new Date(row.deadline) : undefined,
      priority: row.priority,
      customNotes: row.custom_notes
    };
  }
}