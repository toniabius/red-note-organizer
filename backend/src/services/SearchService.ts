import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { PostRepository, PostWithMetadata } from '../repositories/PostRepository';
import { CategoryRepository, CategoryWithMetadata } from '../repositories/CategoryRepository';
import { TodoRepository, TodoItem } from '../repositories/TodoRepository';
import { PaginatedResponse } from '../../../shared/src/types/ApiTypes';

export interface SearchFilters {
  /** Search query string */
  query?: string;
  /** Category ID or type filter */
  categoryId?: string;
  categoryType?: 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
  /** Date range filters */
  startDate?: Date;
  endDate?: Date;
  /** Todo-specific filters */
  completed?: boolean;
  hasDeadline?: boolean;
  overdue?: boolean;
  priority?: number;
  /** Author filter */
  author?: string;
  /** Pagination */
  page?: number;
  limit?: number;
}

export interface SearchResult {
  post: PostWithMetadata;
  categories: CategoryWithMetadata[];
  todo?: TodoItem;
  /** Search relevance score */
  relevance: number;
  /** Highlighted content snippets */
  highlights: string[];
}

export interface SearchSuggestion {
  type: 'category' | 'author' | 'tag' | 'query';
  value: string;
  count: number;
}

export class SearchService {
  private postRepository: PostRepository;
  private categoryRepository: CategoryRepository;
  private todoRepository: TodoRepository;
  private db: Database<sqlite3.Database, sqlite3.Statement>;

  constructor(
    db: Database<sqlite3.Database, sqlite3.Statement>,
    postRepository: PostRepository,
    categoryRepository: CategoryRepository,
    todoRepository: TodoRepository
  ) {
    this.db = db;
    this.postRepository = postRepository;
    this.categoryRepository = categoryRepository;
    this.todoRepository = todoRepository;
  }

  /**
   * Perform comprehensive search with filters and pagination
   */
  async search(filters: SearchFilters): Promise<PaginatedResponse<SearchResult>> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;

    // For now, let's get all matching results and handle pagination in memory
    // This is simpler and avoids the JSON parsing issues
    const { query, params } = this.buildSearchQuery(filters, 10000, 0); // Get a large number of results
    
    // Execute search
    const rows = await this.db.all(query, params);
    
    // Process results and apply additional filtering
    let allResults: SearchResult[] = [];
    for (const row of rows) {
      const post = this.mapRowToPost(row);
      
      // Apply tag filtering if needed (since we removed it from SQL)
      if (filters.query) {
        const searchTerm = filters.query.toLowerCase();
        const matchesTitle = post.title.toLowerCase().includes(searchTerm);
        const matchesContent = post.content.toLowerCase().includes(searchTerm);
        const matchesAuthor = post.author?.toLowerCase().includes(searchTerm);
        const matchesTags = post.tags?.some(tag => tag.toLowerCase().includes(searchTerm));
        
        if (!matchesTitle && !matchesContent && !matchesAuthor && !matchesTags) {
          continue; // Skip this post if it doesn't match
        }
      }
      
      const categories = await this.categoryRepository.getCategoriesForPost(post.id);
      const todo = await this.todoRepository.findByPostId(post.id);
      
      const relevance = this.calculateRelevance(post, filters.query);
      const highlights = this.generateHighlights(post, filters.query);

      allResults.push({
        post,
        categories,
        todo: todo || undefined,
        relevance,
        highlights
      });
    }

    // Apply pagination to filtered results
    const total = allResults.length;
    const startIndex = (page - 1) * limit;
    const results = allResults.slice(startIndex, startIndex + limit);

    return {
      items: results,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  /**
   * Get search suggestions based on partial query
   */
  async getSuggestions(query: string, limit: number = 10): Promise<SearchSuggestion[]> {
    const suggestions: SearchSuggestion[] = [];
    const searchTerm = `%${query.toLowerCase()}%`;

    // Category suggestions
    const categoryRows = await this.db.all(
      `SELECT c.name, COUNT(pc.post_id) as count
       FROM categories c
       LEFT JOIN post_categories pc ON c.id = pc.category_id
       WHERE LOWER(c.name) LIKE ?
       GROUP BY c.id, c.name
       ORDER BY count DESC
       LIMIT ?`,
      [searchTerm, limit]
    );

    for (const row of categoryRows) {
      suggestions.push({
        type: 'category',
        value: row.name,
        count: row.count
      });
    }

    // Author suggestions
    const authorRows = await this.db.all(
      `SELECT author, COUNT(*) as count
       FROM posts
       WHERE LOWER(author) LIKE ? AND author IS NOT NULL
       GROUP BY author
       ORDER BY count DESC
       LIMIT ?`,
      [searchTerm, limit]
    );

    for (const row of authorRows) {
      suggestions.push({
        type: 'author',
        value: row.author,
        count: row.count
      });
    }

    // Tag suggestions - simplified approach to avoid JSON parsing issues
    const posts = await this.postRepository.findAll();
    const tagCounts = new Map<string, number>();
    
    for (const post of posts) {
      if (post.tags) {
        for (const tag of post.tags) {
          if (tag.toLowerCase().includes(query.toLowerCase())) {
            tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
          }
        }
      }
    }

    const tagSuggestions = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({
        type: 'tag' as const,
        value: tag,
        count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    suggestions.push(...tagSuggestions);

    return suggestions.slice(0, limit);
  }

  /**
   * Get popular search terms and filters
   */
  async getPopularFilters(): Promise<{
    categories: { name: string; count: number }[];
    authors: { name: string; count: number }[];
    tags: { name: string; count: number }[];
  }> {
    // Popular categories
    const categories = await this.db.all(
      `SELECT c.name, COUNT(pc.post_id) as count
       FROM categories c
       LEFT JOIN post_categories pc ON c.id = pc.category_id
       GROUP BY c.id, c.name
       HAVING count > 0
       ORDER BY count DESC
       LIMIT 10`
    );

    // Popular authors
    const authors = await this.db.all(
      `SELECT author as name, COUNT(*) as count
       FROM posts
       WHERE author IS NOT NULL
       GROUP BY author
       ORDER BY count DESC
       LIMIT 10`
    );

    // Popular tags - simplified approach
    const posts = await this.postRepository.findAll();
    const tagCounts = new Map<string, number>();
    
    for (const post of posts) {
      if (post.tags) {
        for (const tag of post.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }
    }

    const popularTags = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      categories: categories.map(row => ({ name: row.name, count: row.count })),
      authors: authors.map(row => ({ name: row.name, count: row.count })),
      tags: popularTags
    };
  }

  /**
   * Build the main search query with all filters
   */
  private buildSearchQuery(filters: SearchFilters, limit: number, offset: number): { query: string; params: any[] } {
    let query = `
      SELECT DISTINCT p.*
      FROM posts p
      LEFT JOIN post_categories pc ON p.id = pc.post_id
      LEFT JOIN categories c ON pc.category_id = c.id
      LEFT JOIN todo_items t ON p.id = t.post_id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Text search
    if (filters.query) {
      query += ` AND (
        p.title LIKE ? OR 
        p.content LIKE ? OR 
        p.author LIKE ?
      )`;
      const searchTerm = `%${filters.query}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    // Category filters
    if (filters.categoryId) {
      query += ` AND c.id = ?`;
      params.push(filters.categoryId);
    }

    if (filters.categoryType) {
      query += ` AND c.type = ?`;
      params.push(filters.categoryType);
    }

    // Date range filters
    if (filters.startDate) {
      query += ` AND p.save_date >= ?`;
      params.push(filters.startDate.toISOString());
    }

    if (filters.endDate) {
      query += ` AND p.save_date <= ?`;
      params.push(filters.endDate.toISOString());
    }

    // Author filter
    if (filters.author) {
      query += ` AND p.author = ?`;
      params.push(filters.author);
    }

    // Todo-specific filters
    if (filters.completed !== undefined) {
      query += ` AND t.is_completed = ?`;
      params.push(filters.completed);
    }

    if (filters.hasDeadline !== undefined) {
      if (filters.hasDeadline) {
        query += ` AND t.deadline IS NOT NULL`;
      } else {
        query += ` AND (t.deadline IS NULL OR t.post_id IS NULL)`;
      }
    }

    if (filters.overdue) {
      query += ` AND t.deadline < ? AND t.is_completed = 0`;
      params.push(new Date().toISOString());
    }

    if (filters.priority !== undefined) {
      query += ` AND t.priority = ?`;
      params.push(filters.priority);
    }

    // Ordering and pagination
    query += ` ORDER BY p.save_date DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    return { query, params };
  }

  /**
   * Build count query for pagination
   */
  private buildCountQuery(filters: SearchFilters): { query: string; params: any[] } {
    let query = `
      SELECT COUNT(DISTINCT p.id) as count
      FROM posts p
      LEFT JOIN post_categories pc ON p.id = pc.post_id
      LEFT JOIN categories c ON pc.category_id = c.id
      LEFT JOIN todo_items t ON p.id = t.post_id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Apply the same filters as the main query (without pagination)
    if (filters.query) {
      query += ` AND (
        p.title LIKE ? OR 
        p.content LIKE ? OR 
        p.author LIKE ?
      )`;
      const searchTerm = `%${filters.query}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (filters.categoryId) {
      query += ` AND c.id = ?`;
      params.push(filters.categoryId);
    }

    if (filters.categoryType) {
      query += ` AND c.type = ?`;
      params.push(filters.categoryType);
    }

    if (filters.startDate) {
      query += ` AND p.save_date >= ?`;
      params.push(filters.startDate.toISOString());
    }

    if (filters.endDate) {
      query += ` AND p.save_date <= ?`;
      params.push(filters.endDate.toISOString());
    }

    if (filters.author) {
      query += ` AND p.author = ?`;
      params.push(filters.author);
    }

    if (filters.completed !== undefined) {
      query += ` AND t.is_completed = ?`;
      params.push(filters.completed);
    }

    if (filters.hasDeadline !== undefined) {
      if (filters.hasDeadline) {
        query += ` AND t.deadline IS NOT NULL`;
      } else {
        query += ` AND (t.deadline IS NULL OR t.post_id IS NULL)`;
      }
    }

    if (filters.overdue) {
      query += ` AND t.deadline < ? AND t.is_completed = 0`;
      params.push(new Date().toISOString());
    }

    if (filters.priority !== undefined) {
      query += ` AND t.priority = ?`;
      params.push(filters.priority);
    }

    return { query, params };
  }

  /**
   * Calculate relevance score for search results
   */
  private calculateRelevance(post: PostWithMetadata, query?: string): number {
    if (!query) return 1.0;

    const searchTerm = query.toLowerCase();
    let score = 0;

    // Title matches are more important
    if (post.title.toLowerCase().includes(searchTerm)) {
      score += 3;
    }

    // Content matches
    if (post.content.toLowerCase().includes(searchTerm)) {
      score += 2;
    }

    // Author matches
    if (post.author?.toLowerCase().includes(searchTerm)) {
      score += 1;
    }

    // Tag matches
    if (post.tags?.some(tag => tag.toLowerCase().includes(searchTerm))) {
      score += 1;
    }

    // Normalize score (0-1 range)
    return Math.min(score / 7, 1.0);
  }

  /**
   * Generate highlighted content snippets
   */
  private generateHighlights(post: PostWithMetadata, query?: string): string[] {
    if (!query) return [];

    const highlights: string[] = [];
    const searchTerm = query.toLowerCase();
    const maxSnippetLength = 150;

    // Title highlight
    if (post.title.toLowerCase().includes(searchTerm)) {
      highlights.push(this.highlightText(post.title, query, maxSnippetLength));
    }

    // Content highlights
    const contentMatches = this.findTextMatches(post.content, query, 2);
    for (const match of contentMatches) {
      highlights.push(this.highlightText(match, query, maxSnippetLength));
    }

    return highlights.slice(0, 3); // Limit to 3 highlights
  }

  /**
   * Find text matches in content
   */
  private findTextMatches(text: string, query: string, maxMatches: number): string[] {
    const matches: string[] = [];
    const searchTerm = query.toLowerCase();
    const lowerText = text.toLowerCase();
    const snippetLength = 150;

    let startIndex = 0;
    for (let i = 0; i < maxMatches; i++) {
      const matchIndex = lowerText.indexOf(searchTerm, startIndex);
      if (matchIndex === -1) break;

      const snippetStart = Math.max(0, matchIndex - snippetLength / 2);
      const snippetEnd = Math.min(text.length, matchIndex + searchTerm.length + snippetLength / 2);
      
      let snippet = text.substring(snippetStart, snippetEnd);
      if (snippetStart > 0) snippet = '...' + snippet;
      if (snippetEnd < text.length) snippet = snippet + '...';

      matches.push(snippet);
      startIndex = matchIndex + searchTerm.length;
    }

    return matches;
  }

  /**
   * Highlight search terms in text
   */
  private highlightText(text: string, query: string, maxLength: number): string {
    let result = text;
    if (result.length > maxLength) {
      result = result.substring(0, maxLength) + '...';
    }

    // Simple highlighting - in a real app you might want more sophisticated highlighting
    const regex = new RegExp(`(${query})`, 'gi');
    return result.replace(regex, '<mark>$1</mark>');
  }

  /**
   * Map database row to post entity
   */
  private mapRowToPost(row: any): PostWithMetadata {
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
}