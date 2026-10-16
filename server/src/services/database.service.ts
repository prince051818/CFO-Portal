import fs from 'fs';
import path from 'path';
import { db, runInTransaction } from '../db';

export interface TableInfo {
  name: string;
  rowCount: number;
  columns: Array<{ name: string; type: string; notnull: boolean; pk: boolean }>;
}

export interface DatabaseStats {
  dbPath: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  tablesCount: number;
  journalMode: string;
  foreignKeysEnabled: boolean;
  integrityStatus: string;
  lastModified: string;
}

export class DatabaseService {
  private static dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'upvolt_cfo.db');

  /**
   * Retrieves overall database health, file size, and PRAGMA settings
   */
  public static getDatabaseStats(): DatabaseStats {
    let fileSizeBytes = 0;
    let lastModified = '—';

    if (fs.existsSync(this.dbPath)) {
      const stats = fs.statSync(this.dbPath);
      fileSizeBytes = stats.size;
      lastModified = stats.mtime.toISOString();
    }

    const tablesCountRow = db.prepare("SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { count: number };
    const foreignKeysRow = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys: number };
    const integrityRow = db.prepare('PRAGMA integrity_check;').get() as { integrity_check: string };
    const journalModeRow = db.prepare('PRAGMA journal_mode;').get() as { journal_mode: string };

    const formatBytes = (bytes: number): string => {
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    return {
      dbPath: this.dbPath,
      fileSizeBytes,
      fileSizeFormatted: formatBytes(fileSizeBytes),
      tablesCount: tablesCountRow.count,
      journalMode: journalModeRow.journal_mode.toUpperCase(),
      foreignKeysEnabled: foreignKeysRow.foreign_keys === 1,
      integrityStatus: integrityRow.integrity_check,
      lastModified
    };
  }

  /**
   * Lists all user tables with column definitions and row counts
   */
  public static getTables(): TableInfo[] {
    const tableRows = db.prepare(`
      SELECT name 
      FROM sqlite_master 
      WHERE type='table' AND name NOT LIKE 'sqlite_%' 
      ORDER BY name ASC
    `).all() as Array<{ name: string }>;

    const result: TableInfo[] = [];

    for (const t of tableRows) {
      // Safe query for count
      const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${t.name}"`).get() as { count: number };
      const colRows = db.prepare(`PRAGMA table_info("${t.name}")`).all() as any[];

      const columns = colRows.map(c => ({
        name: c.name,
        type: c.type,
        notnull: Boolean(c.notnull),
        pk: Boolean(c.pk)
      }));

      result.push({
        name: t.name,
        rowCount: countRow.count,
        columns
      });
    }

    return result;
  }

  /**
   * Fetches paginated rows from a specific whitelisted table
   */
  public static getTableData(tableName: string, limit = 50, offset = 0): { rows: any[]; totalCount: number } {
    // Validate table name against sqlite_master to prevent SQL injection
    const validTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(tableName);
    if (!validTable) {
      throw new Error(`Table '${tableName}' does not exist.`);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).get() as { count: number };
    const rows = db.prepare(`SELECT * FROM "${tableName}" LIMIT ? OFFSET ?`).all(limit, offset);

    return {
      rows,
      totalCount: countRow.count
    };
  }

  /**
   * Returns path to copy for point-in-time backup
   */
  public static getBackupFilePath(): string {
    if (!fs.existsSync(this.dbPath)) {
      throw new Error('Database file does not exist.');
    }
    return this.dbPath;
  }

  /**
   * Restores database from a designated backup file
   */
  public static restoreFromBackup(backupFilePath: string): void {
    if (!fs.existsSync(backupFilePath)) {
      throw new Error('Backup file does not exist.');
    }

    // Verify SQLite magic header (first 16 bytes must be "SQLite format 3\0")
    const buffer = Buffer.alloc(16);
    const fd = fs.openSync(backupFilePath, 'r');
    fs.readSync(fd, buffer, 0, 16, 0);
    fs.closeSync(fd);

    const header = buffer.toString('utf-8');
    if (!header.startsWith('SQLite format 3')) {
      throw new Error('The uploaded file is not a valid SQLite database.');
    }

    // Close connections or copy safely
    fs.copyFileSync(backupFilePath, this.dbPath);
  }
}
