# Backend - Red Note Organizer API Server

This folder contains the **backend API server** that powers the Red Note Organizer application. It's built with **Node.js**, **Express**, and **TypeScript**.

## What This Code Does

The backend is like the "brain" of the application - it handles all the data processing, storage, and business logic. Think of it as a restaurant kitchen where all the food preparation happens before being served to customers (the frontend).

### Key Responsibilities

1. **Data Storage**: Stores all your Red Note posts in a SQLite database
2. **AI Processing**: Uses OpenAI to automatically categorize your posts
3. **API Endpoints**: Provides REST API endpoints for the frontend to communicate with
4. **Import/Export**: Handles importing Red Note data and exporting organized data
5. **Search**: Provides powerful search functionality across all your posts

## Folder Structure

```
backend/
├── src/                    # Source code (TypeScript)
│   ├── database/          # Database setup and migrations
│   ├── routes/            # API endpoint definitions
│   ├── services/          # Business logic and AI processing
│   ├── repositories/      # Data access layer
│   ├── middleware/        # Express middleware (validation, error handling)
│   ├── utils/             # Helper functions and utilities
│   └── index.ts           # Main server entry point
├── data/                  # SQLite database files
├── dist/                  # Compiled JavaScript (auto-generated)
└── package.json           # Dependencies and scripts
```

## How It Works (For Entry-Level Engineers)

### 1. **Server Setup** (`src/index.ts`)
- Creates an Express server that listens on port 3001
- Sets up CORS to allow frontend communication
- Connects to the SQLite database
- Registers all API routes

### 2. **Database Layer** (`src/database/`)
- **connection.ts**: Establishes connection to SQLite database
- **migrations.ts**: Creates and updates database tables
- **schema.sql**: Defines the database structure (posts, categories, todos, etc.)

### 3. **API Routes** (`src/routes/`)
Each file handles different types of requests:
- **posts.ts**: CRUD operations for Red Note posts
- **categories.ts**: Managing post categories
- **import.ts**: Importing Red Note data
- **export.ts**: Exporting organized data
- **search.ts**: Full-text search functionality
- **todos.ts**: Managing todo items extracted from posts

### 4. **Business Logic** (`src/services/`)
- **CategorizationEngine.ts**: Uses AI to automatically categorize posts
- **ImportProcessor.ts**: Processes imported Red Note data
- **DateExtractionService.ts**: Extracts dates and deadlines from post content
- **SearchService.ts**: Handles complex search queries
- **ExportService.ts**: Formats data for export

### 5. **Data Access** (`src/repositories/`)
- **PostRepository.ts**: Database operations for posts
- **CategoryRepository.ts**: Database operations for categories
- **TodoRepository.ts**: Database operations for todos
- Each repository handles SQL queries for its specific data type

## Key Technologies Used

- **Express.js**: Web framework for creating API endpoints
- **TypeScript**: Adds type safety to JavaScript
- **SQLite**: Lightweight database for storing data
- **OpenAI API**: For AI-powered post categorization
- **Jest**: Testing framework
- **ts-node-dev**: Development server with hot reload

## Common API Endpoints

```
GET    /api/posts           # Get all posts
POST   /api/posts           # Create a new post
PUT    /api/posts/:id       # Update a post
DELETE /api/posts/:id       # Delete a post

GET    /api/categories      # Get all categories
POST   /api/import          # Import Red Note data
GET    /api/export          # Export organized data
GET    /api/search          # Search posts
```

## Development Commands

```bash
# Install dependencies
npm install

# Start development server (with hot reload)
npm run dev

# Build for production
npm run build

# Run tests
npm test

# Start production server
npm start
```

## Environment Variables

Create a `.env` file with:
```
PORT=3001
NODE_ENV=development
OPENAI_API_KEY=your_openai_api_key_here
DATABASE_PATH=./data/database.sqlite
```

## How Data Flows

1. **Import**: User imports Red Note data → `ImportProcessor` processes it → Stored in database
2. **Categorization**: `CategorizationEngine` uses AI to categorize posts automatically
3. **API Requests**: Frontend makes HTTP requests → Routes handle them → Services process business logic → Repositories interact with database
4. **Export**: User requests export → `ExportService` formats data → Returns formatted file

This backend serves as the foundation that makes the Red Note Organizer work, handling all the complex data processing so the frontend can focus on providing a great user experience.