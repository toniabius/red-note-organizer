import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { PostRepository, PostWithMetadata } from '../repositories/PostRepository';
import { CategoryRepository, CategoryWithMetadata } from '../repositories/CategoryRepository';
import { TodoRepository, TodoItem } from '../repositories/TodoRepository';
import { ExtractedDateRepository } from '../repositories/ExtractedDateRepository';
import { SearchService, SearchFilters } from './SearchService';

export type ExportFormat = 'json' | 'csv' | 'markdown';

export interface ExportOptions {
  format: ExportFormat;
  filters?: SearchFilters;
  includeMetadata?: boolean;
  includeCategories?: boolean;
  includeTodos?: boolean;
  includeExtractedDates?: boolean;
}

export interface ExportResult {
  filename: string;
  content: string;
  mimeType: string;
  size: number;
}

export interface ExportProgress {
  total: number;
  processed: number;
  percentage: number;
  status: 'preparing' | 'processing' | 'formatting' | 'complete' | 'error';
  message?: string;
}

export class ExportService {
  private postRepository: PostRepository;
  private categoryRepository: CategoryRepository;
  private todoRepository: TodoRepository;
  private extractedDateRepository: ExtractedDateRepository;
  private searchService: SearchService;
  private db: Database<sqlite3.Database, sqlite3.Statement>;

  constructor(
    db: Database<sqlite3.Database, sqlite3.Statement>,
    postRepository: PostRepository,
    categoryRepository: CategoryRepository,
    todoRepository: TodoRepository,
    extractedDateRepository: ExtractedDateRepository,
    searchService: SearchService
  ) {
    this.db = db;
    this.postRepository = postRepository;
    this.categoryRepository = categoryRepository;
    this.todoRepository = todoRepository;
    this.extractedDateRepository = extractedDateRepository;
    this.searchService = searchService;
  }

  /**
   * Export posts with specified options
   */
  async exportPosts(options: ExportOptions, progressCallback?: (progress: ExportProgress) => void): Promise<ExportResult> {
    try {
      // Prepare export
      this.updateProgress(progressCallback, { total: 0, processed: 0, percentage: 0, status: 'preparing' });

      // Get posts based on filters
      let posts: PostWithMetadata[];
      if (options.filters) {
        const searchResults = await this.searchService.search({
          ...options.filters,
          limit: 10000 // Get all matching results
        });
        posts = searchResults.items.map(result => result.post);
      } else {
        posts = await this.postRepository.findAll();
      }

      if (posts.length === 0) {
        // Return empty export instead of throwing error
        const content = this.formatEmptyExport(options.format);
        return {
          content,
          filename: this.generateFilename(options.format),
          mimeType: this.getMimeType(options.format),
          size: Buffer.byteLength(content, 'utf8')
        };
      }

      this.updateProgress(progressCallback, { 
        total: posts.length, 
        processed: 0, 
        percentage: 0, 
        status: 'processing',
        message: `Found ${posts.length} posts to export`
      });

      // Collect additional data if requested
      const exportData = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        const postData: any = {
          ...post,
          publishDate: post.publishDate.toISOString(),
          saveDate: post.saveDate.toISOString(),
          createdAt: post.createdAt.toISOString(),
          updatedAt: post.updatedAt.toISOString()
        };

        // Add categories if requested
        if (options.includeCategories) {
          postData.categories = await this.categoryRepository.getCategoriesForPost(post.id);
        }

        // Add todo data if requested
        if (options.includeTodos) {
          const todo = await this.todoRepository.findByPostId(post.id);
          if (todo) {
            postData.todo = {
              ...todo,
              completedAt: todo.completedAt?.toISOString(),
              deadline: todo.deadline?.toISOString()
            };
          }
        }

        // Add extracted dates if requested
        if (options.includeExtractedDates) {
          const extractedDates = await this.extractedDateRepository.findByPostId(post.id);
          postData.extractedDates = extractedDates.map(date => ({
            ...date,
            date: date.date.toISOString(),
            createdAt: date.createdAt.toISOString()
          }));
        }

        exportData.push(postData);

        // Update progress
        this.updateProgress(progressCallback, {
          total: posts.length,
          processed: i + 1,
          percentage: Math.round(((i + 1) / posts.length) * 80), // 80% for data collection
          status: 'processing',
          message: `Processing post ${i + 1} of ${posts.length}`
        });
      }

      // Format data based on export format
      this.updateProgress(progressCallback, {
        total: posts.length,
        processed: posts.length,
        percentage: 85,
        status: 'formatting',
        message: `Formatting data as ${options.format.toUpperCase()}`
      });

      let content: string;
      let mimeType: string;
      let filename: string;

      switch (options.format) {
        case 'json':
          content = this.formatAsJSON(exportData, options);
          mimeType = 'application/json';
          filename = `red-note-export-${this.getTimestamp()}.json`;
          break;
        case 'csv':
          content = this.formatAsCSV(exportData, options);
          mimeType = 'text/csv';
          filename = `red-note-export-${this.getTimestamp()}.csv`;
          break;
        case 'markdown':
          content = this.formatAsMarkdown(exportData, options);
          mimeType = 'text/markdown';
          filename = `red-note-export-${this.getTimestamp()}.md`;
          break;
        default:
          throw new Error(`Unsupported export format: ${options.format}`);
      }

      const result: ExportResult = {
        filename,
        content,
        mimeType,
        size: Buffer.byteLength(content, 'utf8')
      };

      this.updateProgress(progressCallback, {
        total: posts.length,
        processed: posts.length,
        percentage: 100,
        status: 'complete',
        message: `Export complete: ${result.filename} (${this.formatFileSize(result.size)})`
      });

      return result;

    } catch (error) {
      this.updateProgress(progressCallback, {
        total: 0,
        processed: 0,
        percentage: 0,
        status: 'error',
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      throw error;
    }
  }

  /**
   * Format data as JSON
   */
  private formatAsJSON(data: any[], options: ExportOptions): string {
    const exportObject = {
      metadata: {
        exportDate: new Date().toISOString(),
        format: 'json',
        totalPosts: data.length,
        options: {
          includeMetadata: options.includeMetadata,
          includeCategories: options.includeCategories,
          includeTodos: options.includeTodos,
          includeExtractedDates: options.includeExtractedDates
        }
      },
      posts: data
    };

    return JSON.stringify(exportObject, null, 2);
  }

  /**
   * Format data as CSV
   */
  private formatAsCSV(data: any[], options: ExportOptions): string {
    if (data.length === 0) {
      return '';
    }

    // Define base columns
    const baseColumns = [
      'id', 'title', 'content', 'author', 'publishDate', 'saveDate', 'sourceUrl'
    ];

    // Add optional columns
    let columns = [...baseColumns];
    if (options.includeMetadata) {
      columns.push('createdAt', 'updatedAt');
    }
    if (data[0].images) {
      columns.push('images');
    }
    if (data[0].tags) {
      columns.push('tags');
    }
    if (options.includeCategories) {
      columns.push('categories');
    }
    if (options.includeTodos) {
      columns.push('isCompleted', 'completedAt', 'deadline', 'priority', 'customNotes');
    }

    // Create CSV header
    const csvRows = [columns.join(',')];

    // Add data rows
    for (const item of data) {
      const row = columns.map(column => {
        let value = item[column];
        
        // Handle special cases
        if (column === 'images' && Array.isArray(value)) {
          value = value.join(';');
        } else if (column === 'tags' && Array.isArray(value)) {
          value = value.join(';');
        } else if (column === 'categories' && Array.isArray(value)) {
          value = value.map((cat: any) => cat.name).join(';');
        } else if (column === 'content' || column === 'title') {
          // Escape content and title for CSV
          value = value ? String(value).replace(/"/g, '""').replace(/\n/g, ' ') : '';
        } else if (['isCompleted', 'completedAt', 'deadline', 'priority', 'customNotes'].includes(column)) {
          // Handle todo fields
          const todoField = column;
          value = item.todo ? item.todo[todoField] : '';
        }

        // Convert to string and handle special characters
        const stringValue = value ? String(value) : '';
        
        // Wrap in quotes if contains comma, newline, or quote
        if (stringValue && (stringValue.includes(',') || stringValue.includes('\n') || stringValue.includes('"'))) {
          return `"${stringValue}"`;
        }

        return stringValue;
      });

      csvRows.push(row.join(','));
    }

    return csvRows.join('\n');
  }

  /**
   * Format data as Markdown
   */
  private formatAsMarkdown(data: any[], options: ExportOptions): string {
    const lines = [];
    
    // Add header
    lines.push('# Red Note Export');
    lines.push('');
    lines.push(`**Export Date:** ${new Date().toISOString()}`);
    lines.push(`**Total Posts:** ${data.length}`);
    lines.push('');

    // Group posts by category if categories are included
    if (options.includeCategories) {
      const postsByCategory = new Map<string, any[]>();
      
      for (const post of data) {
        const categories = post.categories || [];
        if (categories.length === 0) {
          const uncategorized = postsByCategory.get('Uncategorized') || [];
          uncategorized.push(post);
          postsByCategory.set('Uncategorized', uncategorized);
        } else {
          for (const category of categories) {
            const categoryPosts = postsByCategory.get(category.name) || [];
            categoryPosts.push(post);
            postsByCategory.set(category.name, categoryPosts);
          }
        }
      }

      // Output posts by category
      for (const [categoryName, posts] of postsByCategory) {
        lines.push(`## ${categoryName}`);
        lines.push('');
        
        for (const post of posts) {
          lines.push(...this.formatPostAsMarkdown(post, options));
        }
      }
    } else {
      // Output all posts without categorization
      lines.push('## All Posts');
      lines.push('');
      
      for (const post of data) {
        lines.push(...this.formatPostAsMarkdown(post, options));
      }
    }

    return lines.join('\n');
  }

  /**
   * Format a single post as Markdown
   */
  private formatPostAsMarkdown(post: any, options: ExportOptions): string[] {
    const lines = [];
    
    lines.push(`### ${post.title}`);
    lines.push('');
    
    // Add metadata (always include basic metadata in markdown for readability)
    lines.push(`**Author:** ${post.author || 'Unknown'}`);
    lines.push(`**Published:** ${new Date(post.publishDate).toLocaleDateString()}`);
    lines.push(`**Saved:** ${new Date(post.saveDate).toLocaleDateString()}`);
    lines.push(`**Source:** [View Original](${post.sourceUrl})`);
    lines.push('');

    // Add content
    lines.push(post.content);
    lines.push('');

    // Add tags
    if (post.tags && post.tags.length > 0) {
      lines.push(`**Tags:** ${post.tags.join(', ')}`);
      lines.push('');
    }

    // Add todo information
    if (options.includeTodos && post.todo) {
      const todo = post.todo;
      lines.push('**Todo Information:**');
      lines.push(`- Status: ${todo.isCompleted ? '✅ Completed' : '⏳ Pending'}`);
      if (todo.deadline) {
        lines.push(`- Deadline: ${new Date(todo.deadline).toLocaleDateString()}`);
      }
      if (todo.priority) {
        lines.push(`- Priority: ${todo.priority}`);
      }
      if (todo.customNotes) {
        lines.push(`- Notes: ${todo.customNotes}`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');

    return lines;
  }

  /**
   * Update progress callback
   */
  private updateProgress(callback: ((progress: ExportProgress) => void) | undefined, progress: ExportProgress): void {
    if (callback) {
      callback(progress);
    }
  }

  /**
   * Get timestamp for filename
   */
  private getTimestamp(): string {
    return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  }

  /**
   * Format file size in human readable format
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Validate export options
   */
  validateExportOptions(options: ExportOptions): string[] {
    const errors: string[] = [];

    if (!options.format) {
      errors.push('Export format is required');
    } else if (!['json', 'csv', 'markdown'].includes(options.format)) {
      errors.push('Export format must be json, csv, or markdown');
    }

    // Validate filters if provided
    if (options.filters) {
      if (options.filters.page !== undefined && options.filters.page < 1) {
        errors.push('Page number must be greater than 0');
      }
      if (options.filters.limit !== undefined && (options.filters.limit < 1 || options.filters.limit > 10000)) {
        errors.push('Limit must be between 1 and 10000 for exports');
      }
    }

    return errors;
  }

  /**
   * Get export statistics
   */
  async getExportStats(): Promise<{
    totalPosts: number;
    totalCategories: number;
    totalTodos: number;
    completedTodos: number;
    postsWithImages: number;
    postsWithTags: number;
  }> {
    const totalPosts = await this.postRepository.count();
    const categories = await this.categoryRepository.findAll();
    const todoStats = await this.todoRepository.getStats();
    
    const postsWithImages = await this.db.get(
      'SELECT COUNT(*) as count FROM posts WHERE images IS NOT NULL AND images != "null"'
    );
    
    const postsWithTags = await this.db.get(
      'SELECT COUNT(*) as count FROM posts WHERE tags IS NOT NULL AND tags != "null"'
    );

    return {
      totalPosts,
      totalCategories: categories.length,
      totalTodos: todoStats.total,
      completedTodos: todoStats.completed,
      postsWithImages: postsWithImages?.count || 0,
      postsWithTags: postsWithTags?.count || 0
    };
  }

  /**
   * Format empty export based on format
   */
  private formatEmptyExport(format: string): string {
    switch (format) {
      case 'json':
        return JSON.stringify({
          metadata: {
            exportDate: new Date().toISOString(),
            format: 'json',
            totalPosts: 0
          },
          posts: []
        }, null, 2);
      case 'csv':
        return 'id,title,content,author,publishDate,saveDate,sourceUrl\n';
      case 'markdown':
        return '# Red Note Export\n\nNo posts found matching the specified criteria.\n';
      default:
        return '';
    }
  }

  /**
   * Generate filename for export
   */
  private generateFilename(format: string): string {
    const timestamp = this.getTimestamp();
    return `red-note-export-${timestamp}.${format}`;
  }

  /**
   * Get MIME type for format
   */
  private getMimeType(format: string): string {
    switch (format) {
      case 'json':
        return 'application/json';
      case 'csv':
        return 'text/csv';
      case 'markdown':
        return 'text/markdown';
      default:
        return 'text/plain';
    }
  }
}