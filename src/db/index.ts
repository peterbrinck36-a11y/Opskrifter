import fs from "node:fs";
import Database from "better-sqlite3";
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { getDataDir, getDbPath, getImagesDir, getMigrationsDir } from "./paths";
import * as schema from "./schema";
import { cleanupRecipeTags } from "./tag-cleanup";

/**
 * Lazy SQLite singleton.
 *
 * - Never opens the database at module scope, so `next build` is side-effect free.
 * - Creates the data directory, enables WAL + foreign keys, applies migrations once.
 * - Cached on globalThis so Next.js dev hot reloads do not leak connections.
 * - Canonicalizes existing tag rows once per process, after migrations, on first
 *   database access. Failures are logged and never block startup.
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
  __opskrifterTagCleanupDone?: boolean;
};

export interface DbAccessOptions {
  /**
   * Maintenance commands need to inspect raw tag rows before the automatic
   * cleanup runs. Server code must not set this.
   */
  skipTagCleanup?: boolean;
}

export function getDb(): Db {
  return getDbState().db;
}

export function getDbState(options: DbAccessOptions = {}): DbState {
  let state = globalForDb.__opskrifterDb;

  if (!state) {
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

    state = { db, client };
    globalForDb.__opskrifterDb = state;
  }

  if (!options.skipTagCleanup) {
    runAutomaticTagCleanup(state);
  }

  return state;
}

function runAutomaticTagCleanup(state: DbState): void {
  if (globalForDb.__opskrifterTagCleanupDone) return;
  globalForDb.__opskrifterTagCleanupDone = true;

  try {
    const total = state.db
      .select({ total: count() })
      .from(schema.recipes)
      .get()?.total;
    if (!total) return;

    const result = cleanupRecipeTags(state.db);
    if (result.changedCount > 0) {
      console.info(
        `[tags] canonicalized ${result.changedCount} recipe(s) on first database access`,
      );
    }
  } catch (error) {
    // Never let tag maintenance break health checks or app startup.
    console.error(
      "[tags] automatic tag cleanup failed; keeping existing tags",
      error,
    );
  }
}

export function closeDb(): void {
  const state = globalForDb.__opskrifterDb;
  if (!state) return;
  state.client.close();
  delete globalForDb.__opskrifterDb;
}
