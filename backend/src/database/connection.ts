import sqlite3 from 'sqlite3';
import { Database, open } from 'sqlite';
import path from 'path';
import fs from 'fs/promises';

// Database configuration
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/red-note-organizer.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

let db: Database<sqlite3.Database, sqlite3.Statement> | null = null;

/**
 * Initialize and return the SQLite database connection
 */
export async function getDatabase(): Promise<Database<sqlite3.Database, sqlite3.Statement>> {
  if (db) {
    return db;
  }

  try {
    // Ensure the data directory exists
    const dataDir = path.dirname(DB_PATH);
    await fs.mkdir(dataDir, { recursive: true });

    // Open database connection
    db = await open({
      filename: DB_PATH,
      driver: sqlite3.Database
    });

    // Enable foreign key constraints
    await db.exec('PRAGMA foreign_keys = ON');
    
    // Enable WAL mode for better concurrent access
    await db.exec('PRAGMA journal_mode = WAL');

    console.log(`Database connected: ${DB_PATH}`);
    return db;
  } catch (error) {
    console.error('Failed to connect to database:', error);
    throw error;
  }
}

/**
 * Initialize the database schema
 */
export async function initializeDatabase(): Promise<void> {
  try {
    const database = await getDatabase();
    
    // Read and execute schema
    const schema = await fs.readFile(SCHEMA_PATH, 'utf-8');
    await database.exec(schema);
    
    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database schema:', error);
    throw error;
  }
}

/**
 * Close the database connection
 */
export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.close();
    db = null;
    console.log('Database connection closed');
  }
}

/**
 * Execute a database transaction
 */
export async function executeTransaction<T>(
  callback: (db: Database<sqlite3.Database, sqlite3.Statement>) => Promise<T>
): Promise<T> {
  const database = await getDatabase();
  
  try {
    await database.exec('BEGIN TRANSACTION');
    const result = await callback(database);
    await database.exec('COMMIT');
    return result;
  } catch (error) {
    await database.exec('ROLLBACK');
    throw error;
  }
}

/**
 * Check if database exists and is accessible
 */
export async function isDatabaseHealthy(): Promise<boolean> {
  try {
    const database = await getDatabase();
    await database.get('SELECT 1');
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}