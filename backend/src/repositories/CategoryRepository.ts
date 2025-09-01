import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { BaseRepository } from './BaseRepository';
import { PostCategory, CategoryType } from '../../../shared/src/types/PostCategory';

export interface CategoryWithMetadata extends PostCategory {
  createdAt: Date;
}

export interface PostCategorization {
  postId: string;
  categoryId: string;
  confidence: number;
  isManual: boolean;
  createdAt: Date;
}

export class CategoryRepository extends BaseRepository<CategoryWithMetadata> {
  constructor(db: Database<sqlite3.Database, sqlite3.Statement>) {
    super(db, 'categories');
  }

  async findById(id: string): Promise<CategoryWithMetadata | null> {
    const row = await this.db.get(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );
    return row ? this.mapRowToEntity(row) : null;
  }

  async findAll(): Promise<CategoryWithMetadata[]> {
    const rows = await this.db.all('SELECT * FROM categories ORDER BY type, name');
    return rows.map(row => this.mapRowToEntity(row));
  }

  async create(category: Omit<CategoryWithMetadata, 'createdAt'>): Promise<CategoryWithMetadata> {
    const now = new Date().toISOString();
    
    await this.db.run(
      'INSERT INTO categories (id, name, type, subcategory, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [category.id, category.name, category.type, category.subcategory, category.description, now]
    );

    return this.mapRowToEntity({
      ...category,
      created_at: now
    });
  }

  async update(id: string, updates: Partial<CategoryWithMetadata>): Promise<CategoryWithMetadata | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updatedCategory = { ...existing, ...updates };

    await this.db.run(
      'UPDATE categories SET name = ?, type = ?, subcategory = ?, description = ? WHERE id = ?',
      [updatedCategory.name, updatedCategory.type, updatedCategory.subcategory, updatedCategory.description, id]
    );

    return updatedCategory;
  }

  /**
   * Find categories by type
   */
  async findByType(type: CategoryType): Promise<CategoryWithMetadata[]> {
    const rows = await this.db.all(
      'SELECT * FROM categories WHERE type = ? ORDER BY name',
      [type]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Find categories by subcategory
   */
  async findBySubcategory(subcategory: string): Promise<CategoryWithMetadata[]> {
    const rows = await this.db.all(
      'SELECT * FROM categories WHERE subcategory = ? ORDER BY name',
      [subcategory]
    );
    return rows.map(row => this.mapRowToEntity(row));
  }

  /**
   * Check if category name exists
   */
  async existsByName(name: string): Promise<boolean> {
    const row = await this.db.get('SELECT 1 FROM categories WHERE name = ?', [name]);
    return !!row;
  }

  /**
   * Assign category to post
   */
  async assignCategoryToPost(
    postId: string, 
    categoryId: string, 
    confidence: number = 1.0, 
    isManual: boolean = false
  ): Promise<PostCategorization> {
    const now = new Date().toISOString();
    
    await this.db.run(
      `INSERT OR REPLACE INTO post_categories 
       (post_id, category_id, confidence, is_manual, created_at) 
       VALUES (?, ?, ?, ?, ?)`,
      [postId, categoryId, confidence, isManual, now]
    );

    return {
      postId,
      categoryId,
      confidence,
      isManual,
      createdAt: new Date(now)
    };
  }

  /**
   * Remove category assignment from post
   */
  async removeCategoryFromPost(postId: string, categoryId: string): Promise<boolean> {
    const result = await this.db.run(
      'DELETE FROM post_categories WHERE post_id = ? AND category_id = ?',
      [postId, categoryId]
    );
    return (result.changes ?? 0) > 0;
  }

  /**
   * Get all categories assigned to a post
   */
  async getCategoriesForPost(postId: string): Promise<(CategoryWithMetadata & { confidence: number; isManual: boolean })[]> {
    const rows = await this.db.all(
      `SELECT c.*, pc.confidence, pc.is_manual 
       FROM categories c 
       JOIN post_categories pc ON c.id = pc.category_id 
       WHERE pc.post_id = ?
       ORDER BY pc.confidence DESC`,
      [postId]
    );

    return rows.map(row => ({
      ...this.mapRowToEntity(row),
      confidence: row.confidence,
      isManual: Boolean(row.is_manual)
    }));
  }

  /**
   * Get all posts in a category
   */
  async getPostsInCategory(categoryId: string): Promise<string[]> {
    const rows = await this.db.all(
      'SELECT post_id FROM post_categories WHERE category_id = ?',
      [categoryId]
    );
    return rows.map(row => row.post_id);
  }

  /**
   * Get category usage statistics
   */
  async getCategoryStats(): Promise<{ categoryId: string; name: string; postCount: number }[]> {
    const rows = await this.db.all(
      `SELECT c.id as category_id, c.name, COUNT(pc.post_id) as post_count
       FROM categories c
       LEFT JOIN post_categories pc ON c.id = pc.category_id
       GROUP BY c.id, c.name
       ORDER BY post_count DESC`
    );

    return rows.map(row => ({
      categoryId: row.category_id,
      name: row.name,
      postCount: row.post_count
    }));
  }

  /**
   * Remove unused categories
   */
  async removeUnusedCategories(): Promise<number> {
    const result = await this.db.run(
      `DELETE FROM categories 
       WHERE id NOT IN (SELECT DISTINCT category_id FROM post_categories)
       AND type = 'custom'`
    );
    return result.changes ?? 0;
  }

  protected mapRowToEntity(row: any): CategoryWithMetadata {
    return {
      id: row.id,
      name: row.name,
      type: row.type as CategoryType,
      subcategory: row.subcategory,
      description: row.description,
      createdAt: new Date(row.created_at)
    };
  }

  protected mapEntityToRow(entity: CategoryWithMetadata): any {
    return {
      id: entity.id,
      name: entity.name,
      type: entity.type,
      subcategory: entity.subcategory,
      description: entity.description,
      created_at: entity.createdAt.toISOString()
    };
  }
}