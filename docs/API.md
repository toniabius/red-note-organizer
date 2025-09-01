# Red Note Organizer API Documentation

## Overview

The Red Note Organizer API provides endpoints for importing, categorizing, and managing Red Note posts. The API is built with Express.js and TypeScript, offering a RESTful interface for all application functionality.

## Base URL

- **Development**: `http://localhost:3001/api`
- **Production**: `http://localhost:3001/api` (Electron app)

## Authentication

Currently, the API does not require authentication as it's designed for local desktop use. Future versions may include user authentication for multi-user scenarios.

## Response Format

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": {}
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Endpoints

### Posts

#### GET /api/posts

Retrieve all posts with optional filtering.

**Query Parameters:**
- `category` (string): Filter by category ID
- `completed` (boolean): Filter by completion status (to-do items only)
- `startDate` (string): Filter posts after this date (ISO 8601)
- `endDate` (string): Filter posts before this date (ISO 8601)
- `search` (string): Full-text search query
- `limit` (number): Maximum number of results (default: 100)
- `offset` (number): Number of results to skip (default: 0)

**Response:**
```json
{
  "success": true,
  "data": {
    "posts": [
      {
        "id": "post_123",
        "title": "How to make perfect coffee",
        "content": "Step by step guide...",
        "author": "coffee_expert",
        "publishDate": "2024-01-10T08:00:00.000Z",
        "saveDate": "2024-01-10T09:15:00.000Z",
        "sourceUrl": "https://xiaohongshu.com/post/123",
        "images": ["image1.jpg", "image2.jpg"],
        "tags": ["coffee", "tutorial"],
        "category": {
          "id": "cat_tutorial",
          "name": "Tutorial",
          "type": "tutorial",
          "subcategory": "cooking"
        },
        "extractedDates": [
          {
            "date": "2024-01-15T10:00:00.000Z",
            "confidence": 0.85,
            "context": "Try this recipe tomorrow morning",
            "type": "reminder"
          }
        ],
        "isCompleted": false,
        "customNotes": "Want to try this weekend"
      }
    ],
    "total": 150,
    "hasMore": true
  }
}
```

#### GET /api/posts/:id

Retrieve a specific post by ID.

**Response:**
```json
{
  "success": true,
  "data": {
    "post": {
      "id": "post_123",
      "title": "How to make perfect coffee",
      // ... full post object
    }
  }
}
```

#### PUT /api/posts/:id

Update a post (category, completion status, custom notes).

**Request Body:**
```json
{
  "categoryId": "cat_todo",
  "isCompleted": true,
  "customNotes": "Completed successfully!",
  "deadline": "2024-01-20T10:00:00.000Z"
}
```

#### DELETE /api/posts/:id

Delete a post.

**Response:**
```json
{
  "success": true,
  "message": "Post deleted successfully"
}
```

### Categories

#### GET /api/categories

Retrieve all categories.

**Response:**
```json
{
  "success": true,
  "data": {
    "categories": [
      {
        "id": "cat_todo",
        "name": "To-Do",
        "type": "todo",
        "description": "Actionable items with deadlines",
        "postCount": 25
      },
      {
        "id": "cat_tutorial_cooking",
        "name": "Cooking Tutorials",
        "type": "tutorial",
        "subcategory": "cooking",
        "description": "Cooking and recipe tutorials",
        "postCount": 12
      }
    ]
  }
}
```

#### POST /api/categories

Create a new custom category.

**Request Body:**
```json
{
  "name": "My Custom Category",
  "type": "custom",
  "subcategory": "personal",
  "description": "Personal organization category"
}
```

#### PUT /api/categories/:id

Update a category.

**Request Body:**
```json
{
  "name": "Updated Category Name",
  "description": "Updated description"
}
```

#### DELETE /api/categories/:id

Delete a category (moves posts to uncategorized).

### Import

#### POST /api/import/red-note

Import posts from Red Note.

**Request Body:**
```json
{
  "startDate": "2024-01-01T00:00:00.000Z",
  "endDate": "2024-01-31T23:59:59.000Z",
  "credentials": {
    "sessionToken": "your_session_token",
    "userId": "your_user_id"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "importId": "import_123",
    "status": "processing",
    "totalPosts": 0,
    "processedPosts": 0,
    "estimatedTimeRemaining": null
  }
}
```

#### GET /api/import/:importId/status

Get import progress status.

**Response:**
```json
{
  "success": true,
  "data": {
    "importId": "import_123",
    "status": "completed",
    "totalPosts": 150,
    "processedPosts": 150,
    "successfulImports": 148,
    "failedImports": 2,
    "errors": [
      {
        "postId": "failed_post_1",
        "error": "Network timeout",
        "timestamp": "2024-01-15T10:30:00.000Z"
      }
    ]
  }
}
```

### Search

#### GET /api/search

Search posts with advanced filtering.

**Query Parameters:**
- `q` (string): Search query
- `categories` (string[]): Category IDs to search within
- `dateRange` (object): Date range filter
- `contentType` (string): Filter by content type
- `sortBy` (string): Sort field (relevance, date, title)
- `sortOrder` (string): Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "post": {
          // ... post object
        },
        "relevanceScore": 0.95,
        "matchedFields": ["title", "content"],
        "highlights": {
          "title": "How to make perfect <mark>coffee</mark>",
          "content": "This <mark>coffee</mark> recipe will change your life..."
        }
      }
    ],
    "total": 25,
    "searchTime": 0.045,
    "suggestions": ["coffee recipes", "coffee brewing"]
  }
}
```

### Export

#### POST /api/export

Export posts in various formats.

**Request Body:**
```json
{
  "format": "json", // json, csv, markdown
  "filters": {
    "categories": ["cat_todo", "cat_info"],
    "dateRange": {
      "start": "2024-01-01T00:00:00.000Z",
      "end": "2024-01-31T23:59:59.000Z"
    },
    "includeCompleted": true
  },
  "options": {
    "includeImages": false,
    "includeSourceLinks": true,
    "groupByCategory": true
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "exportId": "export_123",
    "downloadUrl": "/api/export/export_123/download",
    "format": "json",
    "fileSize": 2048576,
    "expiresAt": "2024-01-16T10:30:00.000Z"
  }
}
```

#### GET /api/export/:exportId/download

Download exported file.

**Response:** File download with appropriate Content-Type header.

### Statistics

#### GET /api/stats

Get application statistics.

**Response:**
```json
{
  "success": true,
  "data": {
    "totalPosts": 500,
    "categoryCounts": {
      "todo": 125,
      "info": 200,
      "tutorial": 100,
      "cute": 75
    },
    "completedTodos": 45,
    "pendingTodos": 80,
    "recentImports": [
      {
        "date": "2024-01-15T10:00:00.000Z",
        "postCount": 25
      }
    ],
    "topCategories": [
      {
        "categoryId": "cat_info",
        "name": "Information",
        "postCount": 200
      }
    ]
  }
}
```

## Data Models

### Post

```typescript
interface RedNotePost {
  id: string;
  title: string;
  content: string;
  author: string;
  publishDate: Date;
  saveDate: Date;
  sourceUrl: string;
  images?: string[];
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}
```

### Category

```typescript
interface PostCategory {
  id: string;
  name: string;
  type: 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
  subcategory?: string;
  description?: string;
  createdAt: Date;
}
```

### Categorized Post

```typescript
interface CategorizedPost extends RedNotePost {
  category: PostCategory;
  extractedDates?: ExtractedDate[];
  isCompleted?: boolean;
  completedAt?: Date;
  customNotes?: string;
  deadline?: Date;
}
```

### Extracted Date

```typescript
interface ExtractedDate {
  id: number;
  postId: string;
  extractedDate: Date;
  confidence: number;
  context: string;
  dateType: 'deadline' | 'event' | 'reminder';
}
```

## Error Codes

| Code | Description |
|------|-------------|
| `VALIDATION_ERROR` | Invalid input parameters |
| `NOT_FOUND` | Resource not found |
| `IMPORT_ERROR` | Error during import process |
| `CATEGORIZATION_ERROR` | Error during auto-categorization |
| `DATABASE_ERROR` | Database operation failed |
| `EXTERNAL_API_ERROR` | Red Note API error |
| `EXPORT_ERROR` | Error during export process |
| `RATE_LIMIT_ERROR` | Too many requests |

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **Import endpoints**: 5 requests per minute
- **Search endpoints**: 60 requests per minute
- **General endpoints**: 100 requests per minute

Rate limit headers are included in responses:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642248600
```

## WebSocket Events

For real-time updates during import and processing:

### Connection

```javascript
const socket = io('http://localhost:3001');
```

### Events

#### import-progress

Emitted during post import process.

```json
{
  "importId": "import_123",
  "totalPosts": 150,
  "processedPosts": 75,
  "currentPost": {
    "title": "Current post being processed",
    "progress": 0.5
  }
}
```

#### categorization-complete

Emitted when a post is categorized.

```json
{
  "postId": "post_123",
  "category": {
    "id": "cat_tutorial",
    "name": "Tutorial"
  },
  "confidence": 0.85
}
```

#### error

Emitted when an error occurs.

```json
{
  "type": "import_error",
  "message": "Failed to fetch post data",
  "details": {}
}
```

## SDK Usage Examples

### JavaScript/TypeScript

```typescript
import { RedNoteOrganizerAPI } from 'red-note-organizer-sdk';

const api = new RedNoteOrganizerAPI('http://localhost:3001/api');

// Import posts
const importResult = await api.import.redNote({
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-01-31'),
  credentials: {
    sessionToken: 'your_token',
    userId: 'your_user_id'
  }
});

// Search posts
const searchResults = await api.search.posts({
  query: 'coffee recipes',
  categories: ['tutorial'],
  limit: 20
});

// Export data
const exportResult = await api.export.posts({
  format: 'json',
  filters: {
    categories: ['todo']
  }
});
```

## Testing

The API includes comprehensive test coverage. Run tests with:

```bash
npm run test:backend
```

Test categories:
- Unit tests for individual functions
- Integration tests for API endpoints
- End-to-end tests for complete workflows
- Performance tests for large datasets

## Performance Considerations

### Pagination

For endpoints that return large datasets, use pagination:

```javascript
// Get posts with pagination
const response = await fetch('/api/posts?limit=50&offset=100');
```

### Caching

The API implements intelligent caching:
- Category data is cached for 10 minutes
- Search results are cached for 5 minutes
- Post data is cached until modified

### Batch Operations

For bulk operations, use batch endpoints:

```javascript
// Bulk categorize posts
const response = await fetch('/api/posts/bulk-categorize', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    postIds: ['post1', 'post2', 'post3'],
    categoryId: 'cat_todo'
  })
});
```

## Security

### Input Validation

All endpoints validate input data:
- Required fields are enforced
- Data types are validated
- String lengths are limited
- SQL injection prevention

### Rate Limiting

Rate limits are enforced per endpoint type:
- Import: 5 requests/minute
- Search: 60 requests/minute  
- CRUD operations: 100 requests/minute

### Error Handling

Consistent error response format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input parameters",
    "details": {
      "field": "title",
      "issue": "Title is required"
    }
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Development Tools

### API Testing

Use the built-in API tester:
1. Go to Settings → Developer → API Tester
2. Select endpoint and method
3. Enter parameters and test

### Mock Data

Generate test data for development:

```javascript
// Generate mock posts
const response = await fetch('/api/dev/generate-mock-data', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    postCount: 100,
    categories: ['todo', 'info', 'tutorial']
  })
});
```

### Database Inspection

Access database directly (development only):

```javascript
// Execute raw SQL (development mode only)
const response = await fetch('/api/dev/sql', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: 'SELECT COUNT(*) FROM posts WHERE category_id = ?',
    params: ['cat_todo']
  })
});
```

## Changelog

See [CHANGELOG.md](../CHANGELOG.md) for API version history and breaking changes.