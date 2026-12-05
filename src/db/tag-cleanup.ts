import { randomUUID } from "node:crypto";

import { asc, eq, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import type { TagCategory } from "@/lib/schemas/recipe";
import { MAX_RECIPE_TAGS, normalizeTagList } from "@/lib/tags";

import { recipes, tags } from "./schema";
import type * as schema from "./schema";

/**
 * Deployment-safe tag cleanup.
 *
 * This module is callable from the standalone production server: it has no CLI
 * imports and works on any existing Drizzle/better-sqlite3 database instance.
 * It only reads `recipes`/`tags` and rewrites tag rows in a transaction.
 */

export type TagCleanupDb = BetterSQLite3Database<typeof schema>;

export interface TagCleanupTag {
  name: string;
  category: TagCategory;
}

export interface TagCleanupPlan {
  id: string;
  title: string;
  before: TagCleanupTag[];
  after: TagCleanupTag[];
  changed: boolean;
  removed: string[];
  added: string[];
}

export interface TagCleanupResult {
  apply: boolean;
  recipes: number;
  beforeTotal: number;
  afterTotal: number;
  changedCount: number;
  plans: TagCleanupPlan[];
}

export interface TagCleanupOptions {
  /** When false, plan only and leave the database untouched. Defaults to true. */
  apply?: boolean;
}

function planRecipe(
  id: string,
  title: string,
  before: TagCleanupTag[],
): TagCleanupPlan {
  const after = normalizeTagList(before, { max: MAX_RECIPE_TAGS });
  const beforeKeys = before
    .map((tag) => `${tag.category}:${tag.name}`)
    .join("|");
  const afterKeys = after
    .map((tag) => `${tag.category}:${tag.name}`)
    .join("|");
  const beforeNames = new Set(before.map((tag) => tag.name));
  const afterNames = new Set(after.map((tag) => tag.name));

  return {
    id,
    title,
    before,
    after,
    changed: beforeKeys !== afterKeys,
    removed: [...beforeNames].filter((name) => !afterNames.has(name)),
    added: [...afterNames].filter((name) => !beforeNames.has(name)),
  };
}

/**
 * Canonicalizes every recipe's tags, dedupes them, orders them by category and
 * caps each recipe at five. Only the `tags` table is written.
 */
export function cleanupRecipeTags(
  db: TagCleanupDb,
  { apply = true }: TagCleanupOptions = {},
): TagCleanupResult {
  const recipeRows = db
    .select({ id: recipes.id, title: recipes.title })
    .from(recipes)
    .orderBy(asc(recipes.createdAt))
    .all();
  const tagRows = db
    .select({
      recipeId: tags.recipeId,
      name: tags.name,
      category: tags.category,
    })
    .from(tags)
    .orderBy(sql`rowid`)
    .all();

  const tagsByRecipe = new Map<string, TagCleanupTag[]>();
  for (const row of tagRows) {
    const list = tagsByRecipe.get(row.recipeId) ?? [];
    list.push({ name: row.name, category: row.category });
    tagsByRecipe.set(row.recipeId, list);
  }

  const plans = recipeRows.map((row) =>
    planRecipe(row.id, row.title, tagsByRecipe.get(row.id) ?? []),
  );
  const changed = plans.filter((plan) => plan.changed);

  if (apply && changed.length > 0) {
    db.transaction((tx) => {
      for (const plan of changed) {
        tx.delete(tags).where(eq(tags.recipeId, plan.id)).run();
        if (plan.after.length > 0) {
          tx.insert(tags)
            .values(
              plan.after.map((tag) => ({
                id: randomUUID(),
                recipeId: plan.id,
                name: tag.name,
                category: tag.category,
              })),
            )
            .run();
        }
      }
    });
  }

  return {
    apply,
    recipes: plans.length,
    beforeTotal: plans.reduce((total, plan) => total + plan.before.length, 0),
    afterTotal: plans.reduce((total, plan) => total + plan.after.length, 0),
    changedCount: changed.length,
    plans,
  };
}
