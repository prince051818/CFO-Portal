import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'upvolt_cfo.db');

// Ensure data and uploads directory exist
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

export const db = new DatabaseSync(dbPath);

// Enforce foreign key constraints
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase(): void {
  const schemaCandidates = [
    path.join(__dirname, 'schema.sql'),
    path.join(__dirname, '..', 'src', 'db', 'schema.sql'),
    path.join(process.cwd(), 'server', 'src', 'db', 'schema.sql'),
    path.join(process.cwd(), 'server', 'dist', 'db', 'schema.sql')
  ];

  const foundPath = schemaCandidates.find(p => fs.existsSync(p));
  if (!foundPath) {
    throw new Error(`schema.sql not found in candidate paths: ${schemaCandidates.join(', ')}`);
  }

  const schemaSql = fs.readFileSync(foundPath, 'utf-8');
  db.exec(schemaSql);
}

let transactionDepth = 0;

/**
 * Executes a function inside an immediate SQLite database transaction.
 * Supports re-entrant/nested calls seamlessly.
 */
export function runInTransaction<T>(action: () => T): T {
  if (transactionDepth > 0) {
    return action();
  }

  transactionDepth++;
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = action();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback errors if already rolled back
    }
    throw err;
  } finally {
    transactionDepth = Math.max(0, transactionDepth - 1);
  }
}

// Initialize tables on import
initDatabase();
