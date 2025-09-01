# Red Note Organizer

A tool to organize and categorize saved Red Note (小红书) posts into actionable categories.

## Project Structure

```
red-note-organizer/
├── frontend/          # React frontend application
├── backend/           # Node.js/Express API server
├── shared/            # Shared TypeScript types and interfaces
└── package.json       # Root package.json with workspace configuration
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm

### Installation

1. Install all dependencies:
```bash
npm run install:all
```

### Development

1. Start both frontend and backend in development mode:
```bash
npm run dev
```

This will start:
- Frontend on http://localhost:3000
- Backend API on http://localhost:3001

### Building

Build all packages:
```bash
npm run build
```

### Testing

Run all tests:
```bash
npm run test
```

## Architecture

- **Frontend**: React with TypeScript for the user interface
- **Backend**: Node.js with Express for the API server
- **Shared**: Common TypeScript interfaces and types
- **Database**: SQLite for local data storage

## Features

- **Smart Import**: Import saved Red Note posts from specific time periods with progress tracking
- **Automatic Categorization**: AI-powered categorization into todo, info, tutorial, and cute lists
- **Manual Organization**: Manual categorization, custom categories, and bulk operations
- **Date Intelligence**: Automatic deadline and event date extraction from post content
- **Powerful Search**: Full-text search with advanced filtering and saved searches
- **Export Options**: Export data in multiple formats (JSON, CSV, Markdown)
- **Desktop App**: Cross-platform Electron application with offline capabilities

## Documentation

Comprehensive documentation is available in the [docs](docs/) directory:

- **[User Guide](docs/USER_GUIDE.md)** - Complete guide for using the application
- **[Developer Guide](docs/DEVELOPER_GUIDE.md)** - Technical documentation for contributors  
- **[API Documentation](docs/API.md)** - Complete API reference
- **[Troubleshooting Guide](docs/TROUBLESHOOTING.md)** - Solutions for common issues

## Quick Start

1. **Download** the latest release for your platform
2. **Install** following the platform-specific instructions
3. **Launch** the application and complete the initial setup
4. **Import** your Red Note posts using the import wizard
5. **Organize** your posts using the automatic categorization or manual tools

For detailed instructions, see the [User Guide](docs/USER_GUIDE.md).