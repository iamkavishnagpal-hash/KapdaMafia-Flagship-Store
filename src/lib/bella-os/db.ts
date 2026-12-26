import { createClient, type Client } from '@libsql/client';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SCHEMA_STATEMENTS, SCHEMA_VERSION } from './schema';

const DEFAULT_DB_DIR = path.join(process.cwd(), 'data');
const DEFAULT_DB_FILE = path.join(DEFAULT_DB_DIR, 'bella_os.db');
const DEFAULT_BACKUP_DIR = path.join(DEFAULT_DB_DIR, 'backups');

let clientInstance: Client | null = null;
let initializedPath: string | null = null;
let initPromise: Promise<void> | null = null;

export function getBellaDbPath(): string {
  return process.env.BELLA_OS_DB_PATH ? path.resolve(process.env.BELLA_OS_DB_PATH) : DEFAULT_DB_FILE;
}

export function getBellaBackupDir(): string {
  return process.env.BELLA_OS_BACKUP_DIR ? path.resolve(process.env.BELLA_OS_BACKUP_DIR) : DEFAULT_BACKUP_DIR;
}

export function getBellaDb(): Client {
  const dbPath = getBellaDbPath();
  if (!clientInstance || initializedPath !== dbPath) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    clientInstance = createClient({ url: `file:${dbPath}` });
    initializedPath = dbPath;
    initPromise = null;
  }
  return clientInstance;
}

export function resetBellaDbConnection(): void {
  if (clientInstance) {
    try {
      clientInstance.close();
    } catch {
      // ignore close errors during reset
    }
  }
  clientInstance = null;
  initializedPath = null;
  initPromise = null;
}

export async function ensureBellaSchema(): Promise<Client> {
  const db = getBellaDb();
  if (!initPromise) {
    initPromise = (async () => {
      await db.execute('PRAGMA foreign_keys = ON');
      await db.execute('PRAGMA journal_mode = WAL');
      await db.execute('PRAGMA busy_timeout = 5000');

      for (const stmt of SCHEMA_STATEMENTS) {
        await db.execute(stmt);
      }

      const existing = await db.execute({
        sql: 'SELECT version FROM schema_migrations WHERE version = ?',
        args: [SCHEMA_VERSION],
      });
      if (existing.rows.length === 0) {
        await db.execute({
          sql: 'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
          args: [SCHEMA_VERSION, new Date().toISOString()],
        });
      }
    })();
  }
  await initPromise;
  return db;
}

export interface BackupManifest {
  fileName: string;
  filePath: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  counts: Record<string, number>;
}

export async function createVerifiedBackup(): Promise<BackupManifest> {
  const db = await ensureBellaSchema();
  const backupDir = getBellaBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `bella-os-backup-${stamp}.db`;
  const filePath = path.join(backupDir, fileName);

  // SQLite VACUUM INTO produces a consistent, self-contained snapshot safe under WAL.
  const escapedPath = filePath.replace(/'/g, "''");
  await db.execute(`VACUUM INTO '${escapedPath}'`);

  const bytes = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

  // Verify the snapshot by opening it read-only and checking core table counts & GL balance.
  const checkClient = createClient({ url: `file:${filePath}` });
  const counts: Record<string, number> = {};
  try {
    for (const table of ['businesses', 'users', 'items', 'variants', 'sales', 'invoices', 'journals']) {
      const res = await checkClient.execute(`SELECT COUNT(*) as c FROM ${table}`);
      counts[table] = Number(res.rows[0]?.c ?? 0);
    }
    const glCheck = await checkClient.execute(
      'SELECT COALESCE(SUM(debit_paise), 0) as d, COALESCE(SUM(credit_paise), 0) as c FROM journal_lines'
    );
    const debit = Number(glCheck.rows[0]?.d ?? 0);
    const credit = Number(glCheck.rows[0]?.c ?? 0);
    if (debit !== credit) {
      fs.unlinkSync(filePath);
      throw new Error(`Backup verification failed: unbalanced ledger (Dr ${debit} !== Cr ${credit})`);
    }
  } finally {
    checkClient.close();
  }

  const manifest: BackupManifest = {
    fileName,
    filePath,
    createdAt: new Date().toISOString(),
    sizeBytes: bytes.length,
    sha256,
    counts,
  };

  fs.writeFileSync(`${filePath}.manifest.json`, JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

export function listBackups(): BackupManifest[] {
  const backupDir = getBellaBackupDir();
  if (!fs.existsSync(backupDir)) return [];
  return fs
    .readdirSync(backupDir)
    .filter((f) => f.endsWith('.manifest.json'))
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(backupDir, f), 'utf8')) as BackupManifest;
      } catch {
        return null;
      }
    })
    .filter((m): m is BackupManifest => Boolean(m))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
