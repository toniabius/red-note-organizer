import { Database } from 'sqlite';
import sqlite3 from 'sqlite3';
import { getDatabase } from './connection';

export interface Migration {
  version: number;
  name: string;
  up: string;
  down?: string;
}

// Migration history table
const MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`;

/**
 * Available database migrations
 */
const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: `
      -- This migration is handled by schema.sql
      -- Just marking as applied
      SELECT 1;
    `
  }
  // Future migrations can be added here
];

/**
 * Initialize migrations table
 */
async function initializeMigrationsTable(db: Database<sqlite3.Database, sqlite3.Statement>): Promise<void> {
  await db.exec(MIGRATIONS_TABLE);
}

/**
 * Get applied migrations
 */
async function getAppliedMigrations(db: Database<sqlite3.Database, sqlite3.Statement>): Promise<number[]> {
  const rows = await db.all('SELECT version FROM migrations ORDER BY version');
  return rows.map(row => row.version);
}

/**
 * Apply a single migration
 */
async function applyMigration(
  db: Database<sqlite3.Database, sqlite3.Statement>, 
  migration: Migration
): Promise<void> {
  console.log(`Applying migration ${migration.version}: ${migration.name}`);
  
  try {
    await db.exec('BEGIN TRANSACTION');
    
    // Execute migration
    await db.exec(migration.up);
    
    // Record migration as applied
    await db.run(
      'INSERT INTO migrations (version, name) VALUES (?, ?)',
      [migration.version, migration.name]
    );
    
    await db.exec('COMMIT');
    console.log(`Migration ${migration.version} applied successfully`);
  } catch (error) {
    await db.exec('ROLLBACK');
    console.error(`Failed to apply migration ${migration.version}:`, error);
    throw error;
  }
}

/**
 * Run pending migrations
 */
export async function runMigrations(): Promise<void> {
  const db = await getDatabase();
  
  try {
    // Initialize migrations table
    await initializeMigrationsTable(db);
    
    // Get applied migrations
    const appliedMigrations = await getAppliedMigrations(db);
    
    // Find pending migrations
    const pendingMigrations = migrations.filter(
      migration => !appliedMigrations.includes(migration.version)
    );
    
    if (pendingMigrations.length === 0) {
      console.log('No pending migrations');
      return;
    }
    
    console.log(`Found ${pendingMigrations.length} pending migrations`);
    
    // Apply pending migrations in order
    for (const migration of pendingMigrations.sort((a, b) => a.version - b.version)) {
      await applyMigration(db, migration);
    }
    
    console.log('All migrations applied successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}

/**
 * Rollback a migration (if down script is provided)
 */
export async function rollbackMigration(version: number): Promise<void> {
  const db = await getDatabase();
  const migration = migrations.find(m => m.version === version);
  
  if (!migration) {
    throw new Error(`Migration version ${version} not found`);
  }
  
  if (!migration.down) {
    throw new Error(`Migration version ${version} does not support rollback`);
  }
  
  try {
    await db.exec('BEGIN TRANSACTION');
    
    // Execute rollback
    await db.exec(migration.down);
    
    // Remove migration record
    await db.run('DELETE FROM migrations WHERE version = ?', [version]);
    
    await db.exec('COMMIT');
    console.log(`Migration ${version} rolled back successfully`);
  } catch (error) {
    await db.exec('ROLLBACK');
    console.error(`Failed to rollback migration ${version}:`, error);
    throw error;
  }
}

/**
 * Get migration status
 */
export async function getMigrationStatus(): Promise<{
  applied: number[];
  pending: number[];
  total: number;
}> {
  const db = await getDatabase();
  await initializeMigrationsTable(db);
  
  const appliedMigrations = await getAppliedMigrations(db);
  const allMigrations = migrations.map(m => m.version);
  const pendingMigrations = allMigrations.filter(v => !appliedMigrations.includes(v));
  
  return {
    applied: appliedMigrations,
    pending: pendingMigrations,
    total: migrations.length
  };
}