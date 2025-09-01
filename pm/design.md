# Design Document

## Overview

The Red Note Organizer is a web-based application that helps users import, categorize, and manage their saved posts from Red Note (小红书). The system uses natural language processing to automatically categorize posts into actionable to-dos, informational content, tutorials, and entertainment, while providing manual override capabilities and smart features like deadline extraction.

## Architecture

The application follows a modular architecture with clear separation of concerns:

```mermaid
graph TB
    UI[Web UI Layer] --> API[API Layer]
    API --> BL[Business Logic Layer]
    BL --> NLP[NLP Processing Service]
    BL --> DB[Data Storage Layer]
    BL --> EXT[External Services]
    
    subgraph "Business Logic Layer"
        CAT[Categorization Engine]
        DATE[Date Extraction Service]
        SEARCH[Search & Filter Service]
        EXPORT[Export Service]
    end
    
    subgraph "Data Storage Layer"
        POSTS[Posts Repository]
        CATS[Categories Repository]
        USER[User Preferences]
    end
    
    subgraph "External Services"
        REDAPI[Red Note API/Scraper]
        NLPAPI[NLP API Service]
    end
```

### Technology Stack
- **Frontend**: React with TypeScript for type safety and modern UI components
- **Backend**: Node.js with Express for API endpoints
- **Database**: SQLite for local storage with potential PostgreSQL upgrade
- **NLP**: Integration with OpenAI API or local NLP models for text analysis
- **UI Framework**: Material-UI or Tailwind CSS for consistent design

## Components and Interfaces

### 1. Data Import Component

**Purpose**: Handle importing posts from Red Note within specified time periods

**Key Interfaces**:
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
}

interface ImportRequest {
  startDate: Date;
  endDate: Date;
  userId: string;
}

interface ImportResult {
  totalPosts: number;
  successfulImports: number;
  failedImports: number;
  errors: ImportError[];
}
```

### 2. Categorization Engine

**Purpose**: Automatically categorize posts using NLP and rule-based logic

**Key Interfaces**:
```typescript
interface CategoryPrediction {
  category: PostCategory;
  confidence: number;
  reasoning: string;
}

interface PostCategory {
  id: string;
  name: string;
  type: 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
  subcategory?: string;
  description?: string;
}

interface CategorizedPost extends RedNotePost {
  category: PostCategory;
  extractedDates?: Date[];
  isCompleted?: boolean;
  completedAt?: Date;
  customNotes?: string;
}
```

### 3. Date Extraction Service

**Purpose**: Extract dates and deadlines from post content

**Key Interfaces**:
```typescript
interface ExtractedDate {
  date: Date;
  confidence: number;
  context: string;
  type: 'deadline' | 'event' | 'reminder';
}

interface DateExtractionResult {
  dates: ExtractedDate[];
  suggestedDeadline?: Date;
}
```

### 4. User Interface Components

**Main Dashboard**:
- Time period selector
- Import progress indicator
- Category overview cards with counts
- Quick actions (import, export, search)

**Category Views**:
- **To-Do List**: Checkable items with deadlines, priority sorting
- **Info List**: Grouped by topics with expandable sections
- **Tutorial List**: Categorized with subcategory filters
- **Cute List**: Grid view with image previews

**Post Detail Modal**:
- Full content display
- Source link
- Category reassignment dropdown
- Custom notes field
- Date/deadline editor

## Data Models

### Core Data Schema

```sql
-- Posts table
CREATE TABLE posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT,
    publish_date DATETIME,
    save_date DATETIME,
    source_url TEXT NOT NULL,
    images TEXT, -- JSON array
    tags TEXT,   -- JSON array
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Categories table
CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('todo', 'info', 'tutorial', 'cute', 'custom')),
    subcategory TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Post categorizations table
CREATE TABLE post_categories (
    post_id TEXT,
    category_id TEXT,
    confidence REAL,
    is_manual BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, category_id),
    FOREIGN KEY (post_id) REFERENCES posts(id),
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- Todo items table (extends posts for todo-specific data)
CREATE TABLE todo_items (
    post_id TEXT PRIMARY KEY,
    is_completed BOOLEAN DEFAULT FALSE,
    completed_at DATETIME,
    deadline DATETIME,
    priority INTEGER DEFAULT 0,
    custom_notes TEXT,
    FOREIGN KEY (post_id) REFERENCES posts(id)
);

-- Extracted dates table
CREATE TABLE extracted_dates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id TEXT,
    extracted_date DATETIME,
    confidence REAL,
    context TEXT,
    date_type TEXT CHECK (date_type IN ('deadline', 'event', 'reminder')),
    FOREIGN KEY (post_id) REFERENCES posts(id)
);
```

## Error Handling

### Import Error Handling
- **Network failures**: Retry mechanism with exponential backoff
- **Rate limiting**: Respect Red Note API limits with queue management
- **Invalid data**: Log errors and continue processing valid posts
- **Authentication issues**: Clear error messages with re-authentication flow

### Processing Error Handling
- **NLP service failures**: Fallback to rule-based categorization
- **Date extraction errors**: Mark as uncertain and allow manual input
- **Database errors**: Transaction rollback and user notification

### User Experience Error Handling
- **Loading states**: Progress indicators for long operations
- **Graceful degradation**: Core functionality works even if advanced features fail
- **Error recovery**: Clear instructions for resolving common issues

## Testing Strategy

### Unit Testing
- **Data models**: Validation and business logic
- **Categorization engine**: Test with sample posts for accuracy
- **Date extraction**: Test various date formats and languages
- **API endpoints**: Request/response validation

### Integration Testing
- **Import workflow**: End-to-end post import and categorization
- **Database operations**: CRUD operations and data integrity
- **External API integration**: Mock Red Note API responses

### User Acceptance Testing
- **Category accuracy**: Manual verification of auto-categorization
- **UI responsiveness**: Test with large datasets
- **Export functionality**: Verify exported data completeness
- **Cross-browser compatibility**: Test on major browsers

### Performance Testing
- **Large dataset handling**: Test with 1000+ posts
- **Search performance**: Response times for complex queries
- **Memory usage**: Monitor for memory leaks during long sessions

## Security Considerations

### Data Privacy
- **Local storage**: Keep user data on local machine when possible
- **API credentials**: Secure storage of Red Note authentication tokens
- **Data encryption**: Encrypt sensitive data at rest

### Input Validation
- **SQL injection prevention**: Parameterized queries
- **XSS protection**: Sanitize user inputs and post content
- **File upload security**: Validate and sanitize imported data

### Authentication & Authorization
- **User sessions**: Secure session management
- **API rate limiting**: Prevent abuse of external services
- **Data access controls**: Ensure users only access their own data

## Deployment and Scalability

### Initial Deployment
- **Desktop application**: Electron wrapper for cross-platform support
- **Local database**: SQLite for simplicity and privacy
- **Offline capability**: Core features work without internet

### Future Scalability Options
- **Cloud deployment**: Web application with user accounts
- **Database scaling**: Migration path to PostgreSQL
- **API optimization**: Caching and performance improvements
- **Multi-user support**: Shared categories and collaboration features