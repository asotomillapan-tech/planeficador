import { createClient, type Client } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';
import type { StorageEngine } from './coreApi.ts';

let dbClient: Client | null = null;
let activeEngine: StorageEngine = 'local-sqlite';
let sqliteTuned = false;

function resolveTursoConfig(): { url: string; authToken?: string; engine: StorageEngine } {
  const rawUrl = (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '').trim();
  const rawToken = (process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || '').trim();

  if (
    rawUrl &&
    !rawUrl.startsWith('MY_') &&
    (rawUrl.startsWith('libsql://') ||
      rawUrl.startsWith('https://') ||
      rawUrl.startsWith('http://') ||
      rawUrl.startsWith('ws://') ||
      rawUrl.startsWith('wss://'))
  ) {
    return {
      url: rawUrl,
      authToken: rawToken || undefined,
      engine: 'turso',
    };
  }

  const dataDir = path.resolve(process.cwd(), '.data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'planeficador.db');
  return {
    url: `file:${dbPath}`,
    engine: 'local-sqlite',
  };
}

export async function tuneDatabaseEngine(client: Client): Promise<void> {
  if (sqliteTuned || activeEngine !== 'local-sqlite') return;
  sqliteTuned = true;
  const pragmas = [
    'PRAGMA journal_mode = WAL',
    'PRAGMA synchronous = NORMAL',
    'PRAGMA cache_size = -16000',
    'PRAGMA temp_store = MEMORY',
    'PRAGMA busy_timeout = 5000',
    'PRAGMA foreign_keys = ON',
  ];
  for (const sql of pragmas) {
    try {
      await client.execute(sql);
    } catch {
      // Ignore unsupported pragmas on remote/readonly environments
    }
  }
}

export function getDbClient(): Client {
  if (!dbClient) {
    const cfg = resolveTursoConfig();
    activeEngine = cfg.engine;
    dbClient = createClient({
      url: cfg.url,
      authToken: cfg.authToken,
    });
  }
  return dbClient;
}

export function getStorageEngine(): StorageEngine {
  getDbClient();
  return activeEngine;
}
