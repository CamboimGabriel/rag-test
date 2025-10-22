/**
 * Database utilities using better-sqlite3
 */

import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

export interface ChunkRecord {
  id: number;
  text: string;
  page: number;
  chunk_index: number;
  chunk_size: number;
  token_count: number;
  created_at: string;
}

const DB_DIR = path.join(process.cwd(), "db");
const DB_PATH = path.join(DB_DIR, "rag.db");

/**
 * Ensure database directory exists
 */
function ensureDbDir() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

/**
 * Initialize database schema
 */
export function initDatabase(): Database.Database {
  ensureDbDir();

  const db = new Database(DB_PATH);

  // Create chunks table
  db.exec(`
    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      page INTEGER NOT NULL,
      chunk_index INTEGER NOT NULL,
      chunk_size INTEGER NOT NULL,
      token_count INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create index for faster queries
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_chunk_index ON chunks(chunk_index);
    CREATE INDEX IF NOT EXISTS idx_page ON chunks(page);
  `);

  return db;
}

/**
 * Get database connection
 */
export function getDatabase(): Database.Database {
  ensureDbDir();
  return new Database(DB_PATH);
}

/**
 * Insert chunks into database
 */
export function insertChunks(
  db: Database.Database,
  chunks: Array<{
    text: string;
    page: number;
    chunkIndex: number;
    tokenCount: number;
  }>
): void {
  const insert = db.prepare(`
    INSERT INTO chunks (text, page, chunk_index, chunk_size, token_count)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction(
    (
      chunks: Array<{
        text: string;
        page: number;
        chunkIndex: number;
        tokenCount: number;
      }>
    ) => {
      for (const chunk of chunks) {
        insert.run(
          chunk.text,
          chunk.page,
          chunk.chunkIndex,
          chunk.text.length,
          chunk.tokenCount
        );
      }
    }
  );

  insertMany(chunks);
}

/**
 * Get all chunks from database
 */
export function getAllChunks(db: Database.Database): ChunkRecord[] {
  const stmt = db.prepare(`
    SELECT id, text, page, chunk_index, chunk_size, token_count, created_at
    FROM chunks
    ORDER BY chunk_index
  `);

  return stmt.all() as ChunkRecord[];
}

/**
 * Get chunk by ID
 */
export function getChunkById(
  db: Database.Database,
  id: number
): ChunkRecord | undefined {
  const stmt = db.prepare(`
    SELECT id, text, page, chunk_index, chunk_size, token_count, created_at
    FROM chunks
    WHERE id = ?
  `);

  return stmt.get(id) as ChunkRecord | undefined;
}

/**
 * Clear all chunks (for re-ingestion)
 */
export function clearChunks(db: Database.Database): void {
  db.exec("DELETE FROM chunks");
}

/**
 * Get database statistics
 */
export function getStats(db: Database.Database): {
  totalChunks: number;
  totalTokens: number;
  totalPages: number;
} {
  const stmt = db.prepare(`
    SELECT 
      COUNT(*) as total_chunks,
      SUM(token_count) as total_tokens,
      COUNT(DISTINCT page) as total_pages
    FROM chunks
  `);

  const result = stmt.get() as {
    total_chunks: number;
    total_tokens: number;
    total_pages: number;
  };

  return {
    totalChunks: result.total_chunks,
    totalTokens: result.total_tokens,
    totalPages: result.total_pages,
  };
}
