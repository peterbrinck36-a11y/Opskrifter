import fs from "node:fs";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { getDataDir, getDbPath, getImagesDir, getMigrationsDir } from "./paths";
import * as schema from "./schema";

/**
 * Lazy SQLite singleton.
 *
 * - Never opens the database at module scope, so `next build` is side-effect free.
 * - Creates the data directory, enables WAL + foreign keys, applies migrations once.
 * - Cached on globalThis so Next.js dev hot reloads do not leak connections.
 */

function createDb(client: Database.Database) {
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof createDb>;

interface DbState {
  db: Db;
  client: Database.Database;
}

const globalForDb = globalThis as unknown as {
  __opskrifterDb?: DbState;
};

export function getDb(): Db {
  return getDbState().db;
}

export function getDbState(): DbState {
  if (globalForDb.__opskrifterDb) return globalForDb.__opskrifterDb;

  fs.mkdirSync(getDataDir(), { recursive: true });
  fs.mkdirSync(getImagesDir(), { recursive: true });

  const client = new Database(getDbPath());
  client.pragma("journal_mode = WAL");
  client.pragma("foreign_keys = ON");
  client.pragma("busy_timeout = 5000");
  client.pragma("synchronous = NORMAL");

  const db = createDb(client);
  const migrationsFolder = getMigrationsDir();
  if (fs.existsSync(migrationsFolder)) {
    migrate(db, { migrationsFolder });
  }

  const state: DbState = { db, client };
  globalForDb.__opskrifterDb = state;
  return state;
}

export function closeDb(): void {
  const state = globalForDb.__opskrifterDb;
  if (!state) return;
  state.client.close();
  delete globalForDb.__opskrifterDb;
}
