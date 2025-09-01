# Shared - Common Types and Interfaces

This folder contains **shared TypeScript types and interfaces** used by both the frontend and backend. It's like a "common language" that ensures both parts of the application understand each other perfectly.

## What This Code Does

The shared folder is like a **dictionary** that defines what different pieces of data look like. It ensures that when the frontend sends data to the backend (or vice versa), both sides know exactly what to expect.

### Why We Need Shared Types

Imagine you're ordering food at a restaurant:
- **Without shared types**: You say "I want food" and the kitchen doesn't know what you mean
- **With shared types**: You say "I want a cheeseburger with fries" and everyone knows exactly what that means

In our app:
- **Without shared types**: Frontend sends `{title: "Buy milk"}` but backend expects `{name: "Buy milk"}`
- **With shared types**: Both sides agree that a todo has a `title` field, preventing confusion

## Folder Structure

```
shared/
├── src/
│   ├── types/             # TypeScript type definitions
│   │   ├── RedNotePost.ts      # Defines what a Red Note post looks like
│   │   ├── PostCategory.ts     # Defines post categories (todo, info, etc.)
│   │   ├── ImportTypes.ts      # Defines import-related data structures
│   │   ├── ApiTypes.ts         # Defines API request/response formats
│   │   └── DateExtraction.ts   # Defines date-related data structures
│   └── index.ts           # Exports all types for easy importing
├── dist/                  # Compiled JavaScript (auto-generated)
└── package.json           # Dependencies and build scripts
```

## How It Works (For Entry-Level Engineers)

### 1. **Type Definitions**
Each file defines the "shape" of different data structures:

```typescript
// Example from RedNotePost.ts
interface RedNotePost {
  id: string;           // Unique identifier
  title: string;        // Post title
  content: string;      // Post content
  author: string;       // Who wrote it
  createdAt: Date;      // When it was created
  category?: string;    // Optional category
}
```

### 2. **Shared Usage**
Both frontend and backend import these types:

```typescript
// In backend (API endpoint)
import { RedNotePost } from 'red-note-organizer-shared';

app.post('/api/posts', (req, res) => {
  const post: RedNotePost = req.body; // TypeScript knows the structure
  // Save post to database
});

// In frontend (React component)
import { RedNotePost } from 'red-note-organizer-shared';

function PostList() {
  const [posts, setPosts] = useState<RedNotePost[]>([]); // Array of posts
  // Display posts
}
```

## Key Type Files Explained

### **RedNotePost.ts** - The Main Data Structure
Defines what a Red Note post looks like:
- Basic info (id, title, content, author)
- Metadata (creation date, likes, shares)
- Categorization info (category, tags)

### **PostCategory.ts** - Category System
Defines the different ways posts can be categorized:
- **todo**: Action items and tasks
- **info**: Informational content
- **tutorial**: How-to guides and tutorials
- **cute**: Entertainment and cute content
- **custom**: User-defined categories

### **ImportTypes.ts** - Import Process Data
Defines structures for importing Red Note data:
- Import progress tracking
- Error handling during import
- Batch processing information

### **ApiTypes.ts** - API Communication
Defines request and response formats:
- Standard API response structure
- Error response format
- Pagination information
- Search query parameters

### **DateExtraction.ts** - Date-Related Data
Defines structures for extracting dates from posts:
- Deadline information
- Event dates
- Reminder settings

## Benefits of Shared Types

### 1. **Type Safety**
```typescript
// This will cause a TypeScript error if title is missing
const post: RedNotePost = {
  id: "123",
  // title: "Missing title", // Error: title is required!
  content: "Some content",
  author: "John"
};
```

### 2. **Auto-completion**
Your IDE will suggest available properties:
```typescript
const post: RedNotePost = {
  id: "123",
  // IDE suggests: title, content, author, createdAt, etc.
};
```

### 3. **Refactoring Safety**
If you change a type definition, TypeScript will show errors everywhere that needs updating.

### 4. **Documentation**
Types serve as living documentation of your data structures.

## Development Commands

```bash
# Install dependencies
npm install

# Build types (compile TypeScript to JavaScript)
npm run build

# Watch for changes and rebuild automatically
npm run dev

# Run tests
npm test
```

## How Types Are Used

### **In Backend Services**
```typescript
import { RedNotePost, PostCategory } from 'red-note-organizer-shared';

class PostService {
  async categorizePost(post: RedNotePost): Promise<PostCategory> {
    // AI categorization logic
    return 'todo'; // TypeScript ensures this is a valid category
  }
}
```

### **In Frontend Components**
```typescript
import { RedNotePost } from 'red-note-organizer-shared';

interface Props {
  posts: RedNotePost[]; // Array of posts with known structure
}

function PostList({ posts }: Props) {
  return (
    <div>
      {posts.map(post => (
        <div key={post.id}>
          <h3>{post.title}</h3>
          <p>{post.content}</p>
          <small>By {post.author}</small>
        </div>
      ))}
    </div>
  );
}
```

## Common Patterns

### **Optional Properties**
```typescript
interface RedNotePost {
  id: string;           // Required
  title: string;        // Required
  category?: string;    // Optional (note the ?)
}
```

### **Union Types**
```typescript
type PostCategory = 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
// Can only be one of these specific values
```

### **Generic Types**
```typescript
interface ApiResponse<T> {
  success: boolean;
  data: T;              // T can be any type
  error?: string;
}

// Usage:
const response: ApiResponse<RedNotePost[]> = await fetchPosts();
```

This shared types system ensures that the frontend and backend always speak the same language, preventing bugs and making development much smoother and more reliable.