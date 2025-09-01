-- Red Note Organizer Database Schema
-- SQLite database schema for storing posts, categories, and related data

-- Posts table - stores imported Red Note posts
CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT,
    publish_date DATETIME,
    save_date DATETIME,
    source_url TEXT NOT NULL,
    images TEXT, -- JSON array of image URLs
    tags TEXT,   -- JSON array of tags
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Categories table - stores post categories and subcategories
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('todo', 'info', 'tutorial', 'cute', 'custom')),
    subcategory TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Post categorizations table - many-to-many relationship between posts and categories
CREATE TABLE IF NOT EXISTS post_categories (
    post_id TEXT,
    category_id TEXT,
    confidence REAL DEFAULT 1.0,
    is_manual BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, category_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- Todo items table - extends posts with todo-specific data
CREATE TABLE IF NOT EXISTS todo_items (
    post_id TEXT PRIMARY KEY,
    is_completed BOOLEAN DEFAULT FALSE,
    completed_at DATETIME,
    deadline DATETIME,
    priority INTEGER DEFAULT 0,
    custom_notes TEXT,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- Extracted dates table - stores dates extracted from post content
CREATE TABLE IF NOT EXISTS extracted_dates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id TEXT NOT NULL,
    extracted_date DATETIME NOT NULL,
    confidence REAL DEFAULT 1.0,
    context TEXT,
    date_type TEXT CHECK (date_type IN ('deadline', 'event', 'reminder')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_posts_save_date ON posts(save_date);
CREATE INDEX IF NOT EXISTS idx_posts_publish_date ON posts(publish_date);
CREATE INDEX IF NOT EXISTS idx_post_categories_post_id ON post_categories(post_id);
CREATE INDEX IF NOT EXISTS idx_post_categories_category_id ON post_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_todo_items_deadline ON todo_items(deadline);
CREATE INDEX IF NOT EXISTS idx_todo_items_completed ON todo_items(is_completed);
CREATE INDEX IF NOT EXISTS idx_extracted_dates_post_id ON extracted_dates(post_id);
CREATE INDEX IF NOT EXISTS idx_extracted_dates_date ON extracted_dates(extracted_date);

-- Insert default categories
INSERT OR IGNORE INTO categories (id, name, type, description) VALUES
    ('todo-default', 'To-Do', 'todo', 'Default category for actionable items'),
    ('info-default', 'Information', 'info', 'Default category for informational content'),
    ('tutorial-cooking', 'Cooking', 'tutorial', 'Cooking tutorials and recipes'),
    ('tutorial-workout', 'Working Out', 'tutorial', 'Exercise and fitness tutorials'),
    ('tutorial-programming', 'Programming', 'tutorial', 'Programming and tech tutorials'),
    ('tutorial-other', 'Other Tutorials', 'tutorial', 'Miscellaneous tutorials'),
    ('cute-default', 'Cute Content', 'cute', 'Entertainment and aesthetic content');