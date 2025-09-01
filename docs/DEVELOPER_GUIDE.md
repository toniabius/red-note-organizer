# Red Note Organizer Developer Guide

## Table of Contents

1. [Development Setup](#development-setup)
2. [Project Architecture](#project-architecture)
3. [Code Organization](#code-organization)
4. [Development Workflow](#development-workflow)
5. [Testing](#testing)
6. [Building and Deployment](#building-and-deployment)
7. [Contributing Guidelines](#contributing-guidelines)
8. [API Development](#api-development)
9. [Frontend Development](#frontend-development)
10. [Database Management](#database-management)
11. [Performance Optimization](#performance-optimization)
12. [Debugging](#debugging)

## Development Setup

### Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Version 8.0.0 or higher
- **Git**: For version control
- **VS Code**: Recommended IDE with extensions:
  - TypeScript and JavaScript Language Features
  - ESLint
  - Prettier
  - Jest Test Explorer

### Initial Setup

1. **Clone the Repository**
   ```bash
   git clone https://github.com/your-org/red-note-organizer.git
   cd red-note-organizer
   ```

2. **Install Dependencies**
   ```bash
   npm run install:all
   ```

3. **Environment Configuration**
   ```bash
   # Backend environment
   cp backend/.env.example backend/.env
   
   # Edit backend/.env with your configuration
   ```

4. **Database Setup**
   ```bash
   npm run db:setup
   ```

5. **Start Development Servers**
   ```bash
   npm run dev
   ```

### Development Environment

The development setup includes:
- **Frontend**: React dev server on `http://localhost:3000`
- **Backend**: Express server on `http://localhost:3001`
- **Database**: SQLite database in `backend/data/`
- **Hot Reload**: Automatic reloading for both frontend and backend changes

## Project Architecture

### Monorepo Structure

```
red-note-organizer/
├── frontend/              # React application
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API service layer
│   │   ├── types/         # TypeScript type definitions
│   │   └── utils/         # Utility functions
│   ├── public/            # Static assets
│   └── package.json
├── backend/               # Node.js API server
│   ├── src/
│   │   ├── routes/        # Express route handlers
│   │   ├── services/      # Business logic services
│   │   ├── repositories/  # Data access layer
│   │   ├── middleware/    # Express middleware
│   │   ├── database/      # Database configuration
│   │   └── utils/         # Utility functions
│   └── package.json
├── shared/                # Shared TypeScript types
│   ├── src/
│   │   └── types/         # Common type definitions
│   └── package.json
├── electron/              # Electron main process
│   ├── main.ts           # Electron main process
│   └── preload.ts        # Preload script
└── package.json          # Root workspace configuration
```

### Technology Stack

#### Frontend
- **React 18**: UI framework with hooks and functional components
- **TypeScript**: Type safety and better developer experience
- **Material-UI**: Component library for consistent design
- **React Router**: Client-side routing
- **React Query**: Server state management and caching
- **Axios**: HTTP client for API requests

#### Backend
- **Node.js**: JavaScript runtime
- **Express**: Web framework
- **TypeScript**: Type safety for backend code
- **SQLite**: Local database storage
- **Jest**: Testing framework
- **Winston**: Logging library

#### Build Tools
- **Webpack**: Module bundler (via Create React App)
- **Electron Builder**: Desktop app packaging
- **ESLint**: Code linting
- **Prettier**: Code formatting
- **Husky**: Git hooks for code quality

## Code Organization

### Frontend Structure

```typescript
// Component organization pattern
src/
├── components/
│   ├── common/           # Reusable UI components
│   │   ├── Button/
│   │   ├── Modal/
│   │   └── LoadingSpinner/
│   ├── features/         # Feature-specific components
│   │   ├── Dashboard/
│   │   ├── TodoList/
│   │   ├── ImportWizard/
│   │   └── CategoryManager/
│   └── layout/           # Layout components
│       ├── Navigation/
│       ├── Sidebar/
│       └── Header/
├── hooks/                # Custom React hooks
│   ├── useApi.ts
│   ├── useLocalStorage.ts
│   └── useDebounce.ts
├── services/             # API and external services
│   ├── api.ts
│   ├── redNoteService.ts
│   └── exportService.ts
├── types/                # TypeScript type definitions
│   ├── api.ts
│   ├── post.ts
│   └── category.ts
└── utils/                # Utility functions
    ├── dateUtils.ts
    ├── formatters.ts
    └── validators.ts
```

### Backend Structure

```typescript
// Service layer pattern
src/
├── routes/               # Express route definitions
│   ├── posts.ts
│   ├── categories.ts
│   ├── import.ts
│   └── export.ts
├── services/             # Business logic
│   ├── CategorizationEngine.ts
│   ├── DateExtractionService.ts
│   ├── ImportProcessor.ts
│   └── SearchService.ts
├── repositories/         # Data access layer
│   ├── BaseRepository.ts
│   ├── PostRepository.ts
│   ├── CategoryRepository.ts
│   └── TodoRepository.ts
├── middleware/           # Express middleware
│   ├── errorHandler.ts
│   ├── validation.ts
│   └── logging.ts
├── database/             # Database configuration
│   ├── connection.ts
│   ├── migrations.ts
│   └── schema.sql
└── utils/                # Utility functions
    ├── logger.ts
    ├── retry.ts
    └── errors.ts
```

### Shared Types

```typescript
// shared/src/types/
export interface RedNotePost {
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

export interface PostCategory {
  id: string;
  name: string;
  type: 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
  subcategory?: string;
  description?: string;
}

export interface CategorizedPost extends RedNotePost {
  category: PostCategory;
  extractedDates?: ExtractedDate[];
  isCompleted?: boolean;
  completedAt?: Date;
  customNotes?: string;
}
```

## Development Workflow

### Git Workflow

1. **Feature Branches**: Create feature branches from `main`
   ```bash
   git checkout -b feature/new-categorization-engine
   ```

2. **Commit Convention**: Use conventional commits
   ```bash
   git commit -m "feat(categorization): add NLP-based categorization"
   git commit -m "fix(import): handle network timeout errors"
   git commit -m "docs(api): update endpoint documentation"
   ```

3. **Pull Requests**: Create PRs for code review
   - Include description of changes
   - Reference related issues
   - Ensure all tests pass
   - Update documentation if needed

### Code Quality

#### Pre-commit Hooks
```json
// .husky/pre-commit
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

npm run lint
npm run type-check
npm run test:changed
```

#### ESLint Configuration
```javascript
// .eslintrc.js
module.exports = {
  extends: [
    '@typescript-eslint/recommended',
    'react-app',
    'react-app/jest'
  ],
  rules: {
    '@typescript-eslint/no-unused-vars': 'error',
    '@typescript-eslint/explicit-function-return-type': 'warn',
    'react-hooks/exhaustive-deps': 'warn'
  }
};
```

#### Prettier Configuration
```json
// .prettierrc
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 80,
  "tabWidth": 2
}
```

### Development Scripts

```json
// package.json scripts
{
  "scripts": {
    "dev": "concurrently \"npm run dev:backend\" \"npm run dev:frontend\"",
    "dev:frontend": "cd frontend && npm start",
    "dev:backend": "cd backend && npm run dev",
    "build": "npm run build:frontend && npm run build:backend",
    "test": "npm run test:frontend && npm run test:backend",
    "lint": "npm run lint:frontend && npm run lint:backend",
    "type-check": "npm run type-check:frontend && npm run type-check:backend"
  }
}
```## 
Testing

### Testing Strategy

#### Unit Tests
- **Coverage Target**: 80% minimum code coverage
- **Test Location**: `__tests__` folders alongside source files
- **Naming Convention**: `ComponentName.test.ts` or `serviceName.test.ts`

#### Integration Tests
- **API Tests**: Test complete request/response cycles
- **Database Tests**: Test repository operations with real database
- **Service Tests**: Test business logic with mocked dependencies

#### End-to-End Tests
- **User Workflows**: Test complete user journeys
- **Cross-browser**: Test on Chrome, Firefox, Safari
- **Performance**: Test with large datasets

### Frontend Testing

```typescript
// Example component test
import { render, screen, fireEvent } from '@testing-library/react';
import { TodoList } from './TodoList';

describe('TodoList', () => {
  it('should mark todo as complete when checkbox is clicked', () => {
    const mockTodos = [
      { id: '1', title: 'Test Todo', isCompleted: false }
    ];
    
    render(<TodoList todos={mockTodos} onToggle={jest.fn()} />);
    
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    
    expect(mockOnToggle).toHaveBeenCalledWith('1', true);
  });
});
```

### Backend Testing

```typescript
// Example service test
import { CategorizationEngine } from '../CategorizationEngine';
import { mockNLPService } from '../../__mocks__/nlpService';

describe('CategorizationEngine', () => {
  let engine: CategorizationEngine;

  beforeEach(() => {
    engine = new CategorizationEngine(mockNLPService);
  });

  it('should categorize cooking post as tutorial', async () => {
    const post = {
      title: 'How to make pasta',
      content: 'Step 1: Boil water...'
    };

    const result = await engine.categorize(post);

    expect(result.category.type).toBe('tutorial');
    expect(result.category.subcategory).toBe('cooking');
    expect(result.confidence).toBeGreaterThan(0.8);
  });
});
```

### Running Tests

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm run test TodoList.test.ts

# Run integration tests only
npm run test:integration
```

## Building and Deployment

### Build Process

#### Development Build
```bash
npm run build:dev
```

#### Production Build
```bash
npm run build:prod
```

#### Electron Packaging
```bash
# Build for current platform
npm run electron:build

# Build for all platforms
npm run electron:build:all

# Build for specific platform
npm run electron:build:win
npm run electron:build:mac
npm run electron:build:linux
```

### Build Configuration

```javascript
// electron-builder configuration
{
  "build": {
    "appId": "com.rednotorganizer.app",
    "productName": "Red Note Organizer",
    "directories": {
      "output": "dist"
    },
    "files": [
      "frontend/build/**/*",
      "backend/dist/**/*",
      "electron/dist/**/*"
    ],
    "mac": {
      "category": "public.app-category.productivity",
      "target": "dmg"
    },
    "win": {
      "target": "nsis"
    },
    "linux": {
      "target": "AppImage"
    }
  }
}
```

### Deployment Pipeline

```yaml
# .github/workflows/build.yml
name: Build and Release

on:
  push:
    tags: ['v*']

jobs:
  build:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest, macos-latest]
    
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm run install:all
      
      - name: Run tests
        run: npm run test
      
      - name: Build application
        run: npm run build
      
      - name: Package Electron app
        run: npm run electron:build
```

## API Development

### Adding New Endpoints

1. **Define Route**
   ```typescript
   // backend/src/routes/newFeature.ts
   import { Router } from 'express';
   import { NewFeatureService } from '../services/NewFeatureService';

   const router = Router();
   const service = new NewFeatureService();

   router.get('/new-feature', async (req, res, next) => {
     try {
       const result = await service.getFeatureData(req.query);
       res.json({ success: true, data: result });
     } catch (error) {
       next(error);
     }
   });

   export default router;
   ```

2. **Implement Service**
   ```typescript
   // backend/src/services/NewFeatureService.ts
   export class NewFeatureService {
     async getFeatureData(params: any): Promise<any> {
       // Business logic implementation
     }
   }
   ```

3. **Add Tests**
   ```typescript
   // backend/src/services/__tests__/NewFeatureService.test.ts
   describe('NewFeatureService', () => {
     // Test implementation
   });
   ```

4. **Update API Documentation**
   - Add endpoint to `docs/API.md`
   - Include request/response examples
   - Document error cases

### Database Migrations

```typescript
// backend/src/database/migrations/001_add_new_table.ts
export const migration001 = {
  up: `
    CREATE TABLE new_feature (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `,
  down: `
    DROP TABLE new_feature;
  `
};
```

## Frontend Development

### Component Development

#### Component Structure
```typescript
// components/FeatureName/FeatureName.tsx
import React from 'react';
import { FeatureNameProps } from './FeatureName.types';
import { useFeatureName } from './FeatureName.hooks';
import './FeatureName.css';

export const FeatureName: React.FC<FeatureNameProps> = ({ prop1, prop2 }) => {
  const { state, actions } = useFeatureName();

  return (
    <div className="feature-name">
      {/* Component JSX */}
    </div>
  );
};
```

#### Custom Hooks
```typescript
// components/FeatureName/FeatureName.hooks.ts
import { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';

export const useFeatureName = () => {
  const [state, setState] = useState(initialState);
  const { data, loading, error } = useApi('/api/feature');

  const actions = {
    updateFeature: (newData: any) => {
      // Action implementation
    }
  };

  return { state, actions, loading, error };
};
```

### State Management

#### Local State with Hooks
```typescript
// For component-specific state
const [localState, setLocalState] = useState(initialValue);
```

#### Global State with Context
```typescript
// contexts/AppContext.tsx
export const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [globalState, setGlobalState] = useState(initialGlobalState);

  return (
    <AppContext.Provider value={{ globalState, setGlobalState }}>
      {children}
    </AppContext.Provider>
  );
};
```

#### Server State with React Query
```typescript
// hooks/useApi.ts
import { useQuery, useMutation } from 'react-query';

export const usePosts = (filters: PostFilters) => {
  return useQuery(['posts', filters], () => api.getPosts(filters));
};

export const useCreatePost = () => {
  return useMutation(api.createPost, {
    onSuccess: () => {
      queryClient.invalidateQueries('posts');
    }
  });
};
```

## Database Management

### Schema Design

```sql
-- Database schema with relationships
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

CREATE INDEX idx_posts_save_date ON posts(save_date);
CREATE INDEX idx_posts_title ON posts(title);
CREATE VIRTUAL TABLE posts_fts USING fts5(title, content, content=posts);
```

### Repository Pattern

```typescript
// repositories/BaseRepository.ts
export abstract class BaseRepository<T> {
  constructor(protected db: Database) {}

  abstract create(entity: Omit<T, 'id'>): Promise<T>;
  abstract findById(id: string): Promise<T | null>;
  abstract update(id: string, updates: Partial<T>): Promise<T>;
  abstract delete(id: string): Promise<void>;
  abstract findAll(filters?: any): Promise<T[]>;
}

// repositories/PostRepository.ts
export class PostRepository extends BaseRepository<Post> {
  async create(post: Omit<Post, 'id'>): Promise<Post> {
    const id = generateId();
    const query = `
      INSERT INTO posts (id, title, content, author, publish_date, save_date, source_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    await this.db.run(query, [id, post.title, post.content, post.author, 
                              post.publishDate, post.saveDate, post.sourceUrl]);
    
    return this.findById(id);
  }

  async searchByContent(searchTerm: string): Promise<Post[]> {
    const query = `
      SELECT * FROM posts 
      WHERE posts.id IN (
        SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?
      )
    `;
    
    return this.db.all(query, [searchTerm]);
  }
}
```

### Database Utilities

```typescript
// database/connection.ts
import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';

export class DatabaseManager {
  private static instance: Database;

  static async getConnection(): Promise<Database> {
    if (!this.instance) {
      this.instance = await open({
        filename: './data/red-note-organizer.db',
        driver: sqlite3.Database
      });
      
      await this.runMigrations();
    }
    
    return this.instance;
  }

  private static async runMigrations(): Promise<void> {
    // Migration logic
  }
}
```

## Performance Optimization

### Frontend Optimization

#### Code Splitting
```typescript
// Lazy load components
const TodoList = lazy(() => import('./components/TodoList/TodoList'));
const Dashboard = lazy(() => import('./components/Dashboard/Dashboard'));

// Route-based code splitting
const App = () => (
  <Router>
    <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        <Route path="/todos" element={<TodoList />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </Suspense>
  </Router>
);
```

#### Memoization
```typescript
// Memoize expensive calculations
const expensiveValue = useMemo(() => {
  return calculateExpensiveValue(data);
}, [data]);

// Memoize components
const MemoizedComponent = React.memo(({ prop1, prop2 }) => {
  return <div>{/* Component content */}</div>;
});

// Memoize callbacks
const handleClick = useCallback((id: string) => {
  onItemClick(id);
}, [onItemClick]);
```

#### Virtual Scrolling
```typescript
// For large lists
import { FixedSizeList as List } from 'react-window';

const VirtualizedList = ({ items }) => (
  <List
    height={600}
    itemCount={items.length}
    itemSize={50}
    itemData={items}
  >
    {({ index, style, data }) => (
      <div style={style}>
        {data[index].title}
      </div>
    )}
  </List>
);
```

### Backend Optimization

#### Database Optimization
```typescript
// Use database indexes
CREATE INDEX idx_posts_category ON post_categories(category_id);
CREATE INDEX idx_posts_date_range ON posts(save_date, publish_date);

// Optimize queries
const getPostsByCategory = async (categoryId: string, limit: number = 50) => {
  const query = `
    SELECT p.*, c.name as category_name
    FROM posts p
    JOIN post_categories pc ON p.id = pc.post_id
    JOIN categories c ON pc.category_id = c.id
    WHERE c.id = ?
    ORDER BY p.save_date DESC
    LIMIT ?
  `;
  
  return db.all(query, [categoryId, limit]);
};
```

#### Caching
```typescript
// In-memory caching
import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTTL: 600 }); // 10 minutes

export const getCachedCategories = async (): Promise<Category[]> => {
  const cacheKey = 'categories';
  let categories = cache.get<Category[]>(cacheKey);
  
  if (!categories) {
    categories = await categoryRepository.findAll();
    cache.set(cacheKey, categories);
  }
  
  return categories;
};
```

## Debugging

### Frontend Debugging

#### React Developer Tools
- Install React DevTools browser extension
- Use Components tab to inspect component state
- Use Profiler tab to identify performance issues

#### Debug Hooks
```typescript
// Custom debug hook
const useDebugValue = (value: any, label: string) => {
  useEffect(() => {
    console.log(`${label}:`, value);
  }, [value, label]);
};

// Usage
const MyComponent = () => {
  const [state, setState] = useState(initialState);
  useDebugValue(state, 'Component State');
  
  return <div>{/* Component content */}</div>;
};
```

### Backend Debugging

#### Logging
```typescript
// utils/logger.ts
import winston from 'winston';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Usage in services
export class ImportService {
  async importPosts(params: ImportParams): Promise<ImportResult> {
    logger.info('Starting post import', { params });
    
    try {
      const result = await this.processImport(params);
      logger.info('Import completed successfully', { result });
      return result;
    } catch (error) {
      logger.error('Import failed', { error, params });
      throw error;
    }
  }
}
```

#### Error Handling
```typescript
// middleware/errorHandler.ts
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logger.error('Unhandled error', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method
  });

  if (error instanceof ValidationError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message,
        details: error.details
      }
    });
  }

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred'
    }
  });
};
```

### Debugging Tools

#### VS Code Configuration
```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Backend",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/backend/src/index.ts",
      "outFiles": ["${workspaceFolder}/backend/dist/**/*.js"],
      "env": {
        "NODE_ENV": "development"
      }
    },
    {
      "name": "Debug Frontend",
      "type": "node",
      "request": "launch",
      "cwd": "${workspaceFolder}/frontend",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["start"]
    }
  ]
}
```

---

## Contributing Guidelines

### Code Style

- Follow TypeScript strict mode
- Use meaningful variable and function names
- Write self-documenting code with comments for complex logic
- Follow the established project structure
- Use consistent naming conventions

### Pull Request Process

1. Create feature branch from `main`
2. Write tests for new functionality
3. Ensure all tests pass
4. Update documentation
5. Create pull request with detailed description
6. Address code review feedback
7. Merge after approval

### Issue Reporting

When reporting bugs or requesting features:
- Use the provided issue templates
- Include steps to reproduce
- Provide system information
- Include relevant logs or screenshots

---

*This developer guide provides comprehensive information for contributing to Red Note Organizer. For user-facing documentation, see the [User Guide](USER_GUIDE.md) and [API Documentation](API.md).*