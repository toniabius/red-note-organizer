import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';

/**
 * Base repository interface with common CRUD operations
 */
export interface IBaseRepository<T, K = string> {
  findById(id: K): Promise<T | null>;
  findAll(): Promise<T[]>;
  create(entity: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  update(id: K, updates: Partial<T>): Promise<T | null>;
  delete(id: K): Promise<boolean>;
}

/**
 * Base repository class with common database operations
 */
export abstract class BaseRepository<T, K = string> implements IBaseRepository<T, K> {
  protected db: Database<sqlite3.Database, sqlite3.Statement>;
  protected tableName: string;

  constructor(db: Database<sqlite3.Database, sqlite3.Statement>, tableName: string) {
    this.db = db;
    this.tableName = tableName;
  }

  abstract findById(id: K): Promise<T | null>;
  abstract findAll(): Promise<T[]>;
  abstract create(entity: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  abstract update(id: K, updates: Partial<T>): Promise<T | null>;

  async delete(id: K): Promise<boolean> {
    const result = await this.db.run(
      `DELETE FROM ${this.tableName} WHERE id = ?`,
      [id]
    );
    return (result.changes ?? 0) > 0;
  }

  /**
   * Helper method to convert database row to entity
   */
  protected abstract mapRowToEntity(row: any): T;

  /**
   * Helper method to convert entity to database row
   */
  protected abstract mapEntityToRow(entity: any): any;
}