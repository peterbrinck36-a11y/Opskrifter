import path from "node:path";

/**
 * Runtime paths. Resolved lazily so `next build` never needs a writable disk.
 * Docker sets DATA_DIR=/app/data; local dev falls back to ./data.
 */

export function getDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  return configured ? path.resolve(configured) : path.join(process.cwd(), "data");
}

export function getDbPath(): string {
  return path.join(getDataDir(), "recipes.db");
}

export function getImagesDir(): string {
  return path.join(getDataDir(), "images");
}

export function getMigrationsDir(): string {
  return path.join(process.cwd(), "drizzle");
}
