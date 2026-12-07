import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  like,
  or,
  type SQL,
} from "drizzle-orm";

import {
  RecipeInputSchema,
  RecipeMetaPatchSchema,
  type RecipeInput,
} from "../lib/schemas/recipe";
import { canonicalizeTag, normalizeTagList } from "../lib/tags";
import { findTimers } from "../lib/timers";
import { getDb } from "./index";
import {
  ingredients,
  recipeVariants,
  recipes,
  steps,
  tags,
  type IngredientRow,
  type RecipeRow,
  type StepRow,
  type TagRow,
} from "./schema";

export type RecipeSummary = RecipeRow & { tags: TagRow[] };

export interface RecipeReference {
  id: string;
  title: string;
}

export interface RecipeVariantReference extends RecipeReference {
  label: string;
}

export interface RecipeDetail extends RecipeRow {
  ingredients: IngredientRow[];
  steps: StepRow[];
  tags: TagRow[];
  parent: RecipeReference | null;
  variants: RecipeVariantReference[];
}

export interface RecipeSearchFilters {
  q?: string;
  tag?: string;
}

export interface CreateRecipeOptions {
  imagePath?: string | null;
  imageThumbPath?: string | null;
  sourceName?: string | null;
  createdAt?: Date;
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

function dedupeTags(input: RecipeInput) {
  return normalizeTagList(input.tags);
}

function normalizeInput(input: RecipeInput): RecipeInput {
  const prep = input.prepMinutes;
  const cook = input.cookMinutes;
  const computedTotal =
    prep !== null || cook !== null ? (prep ?? 0) + (cook ?? 0) : null;

  return {
    ...input,
    totalMinutes: input.totalMinutes ?? computedTotal,
    tags: dedupeTags(input),
  };
}

function composeRawText(ingredient: RecipeInput["ingredients"][number]): string | null {
  if (ingredient.rawText) return ingredient.rawText;
  const amount =
    ingredient.amountNumeric === null
      ? ""
      : `${ingredient.amountNumeric}${
          ingredient.amountMax !== null ? `–${ingredient.amountMax}` : ""
        }`;
  const parts = [
    amount,
    ingredient.unit,
    ingredient.item,
    ingredient.prepNote ? `, ${ingredient.prepNote}` : "",
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  return parts || null;
}

function insertChildren(tx: Tx, recipeId: string, input: RecipeInput): void {
  if (input.ingredients.length > 0) {
    tx.insert(ingredients)
      .values(
        input.ingredients.map((ingredient, index) => ({
          id: randomUUID(),
          recipeId,
          position: index,
          groupName: ingredient.groupName,
          amountNumeric: ingredient.amountNumeric,
          amountMax: ingredient.amountMax,
          unit: ingredient.unit,
          item: ingredient.item,
          prepNote: ingredient.prepNote,
          rawText: composeRawText(ingredient),
          optional: ingredient.optional,
          amountEstimated: ingredient.amountEstimated,
        })),
      )
      .run();
  }

  if (input.steps.length > 0) {
    tx.insert(steps)
      .values(
        input.steps.map((step, index) => ({
          id: randomUUID(),
          recipeId,
          position: index,
          groupName: step.groupName,
          instruction: step.instruction,
          timerSeconds:
            step.timerSeconds ?? findTimers(step.instruction)[0]?.seconds ?? null,
        })),
      )
      .run();
  }

  if (input.tags.length > 0) {
    tx.insert(tags)
      .values(
        input.tags.map((tag) => ({
          id: randomUUID(),
          recipeId,
          name: tag.name,
          category: tag.category,
        })),
      )
      .run();
  }
}

function attachTags(rows: RecipeRow[]): RecipeSummary[] {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((row) => row.id);
  const tagRows = db
    .select()
    .from(tags)
    .where(inArray(tags.recipeId, ids))
    .orderBy(asc(tags.name))
    .all();

  const byRecipe = new Map<string, TagRow[]>();
  for (const tag of tagRows) {
    const list = byRecipe.get(tag.recipeId) ?? [];
    list.push(tag);
    byRecipe.set(tag.recipeId, list);
  }

  return rows.map((row) => ({ ...row, tags: byRecipe.get(row.id) ?? [] }));
}

export function listRecipes(filters: RecipeSearchFilters = {}): RecipeSummary[] {
  const db = getDb();
  const query = (filters.q ?? "").trim();
  const tag = (filters.tag ?? "").trim();
  const conditions: SQL[] = [];

  if (query) {
    const safe = query.replace(/[%_]/g, "").trim();
    if (safe) {
      const pattern = `%${safe}%`;
      const ingredientMatches = db
        .select({ id: ingredients.recipeId })
        .from(ingredients)
        .where(like(ingredients.item, pattern));
      const tagMatches = db
        .select({ id: tags.recipeId })
        .from(tags)
        .where(like(tags.name, pattern));

      const searchClause = or(
        like(recipes.title, pattern),
        like(recipes.description, pattern),
        inArray(recipes.id, ingredientMatches),
        inArray(recipes.id, tagMatches),
      );
      if (searchClause) conditions.push(searchClause);
    }
  }

  if (tag) {
    const matchingIds = db
      .select({ id: tags.recipeId })
      .from(tags)
      .where(eq(tags.name, tag));
    conditions.push(inArray(recipes.id, matchingIds));
  }

  const rows = db
    .select()
    .from(recipes)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(recipes.updatedAt))
    .all();

  return attachTags(rows);
}

export interface TagFacet {
  name: string;
  category: TagRow["category"];
  total: number;
}

export function listTagFacets(): TagFacet[] {
  const db = getDb();
  const rows = db
    .select({
      name: tags.name,
      category: tags.category,
      total: count(),
    })
    .from(tags)
    .groupBy(tags.name, tags.category)
    .orderBy(desc(count()), asc(tags.name))
    .all();

  // Merge case/alias variants and drop anything already outside the vocabulary,
  // so the home filters stay canonical even before a cleanup run.
  const merged = new Map<string, TagFacet>();
  for (const row of rows) {
    const canonical = canonicalizeTag(row.name);
    if (!canonical) continue;
    const existing = merged.get(canonical.name);
    if (existing) {
      existing.total += row.total;
    } else {
      merged.set(canonical.name, {
        name: canonical.name,
        category: canonical.category,
        total: row.total,
      });
    }
  }

  return [...merged.values()].sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name),
  );
}

export function getRecipe(id: string): RecipeDetail | null {
  const db = getDb();
  const row = db.select().from(recipes).where(eq(recipes.id, id)).get();
  if (!row) return null;

  const ingredientRows = db
    .select()
    .from(ingredients)
    .where(eq(ingredients.recipeId, id))
    .orderBy(asc(ingredients.position))
    .all();

  const stepRows = db
    .select()
    .from(steps)
    .where(eq(steps.recipeId, id))
    .orderBy(asc(steps.position))
    .all();

  const tagRows = db
    .select()
    .from(tags)
    .where(eq(tags.recipeId, id))
    .orderBy(asc(tags.name))
    .all();

  const parent = row.parentRecipeId
    ? (db
        .select({ id: recipes.id, title: recipes.title })
        .from(recipes)
        .where(eq(recipes.id, row.parentRecipeId))
        .get() ?? null)
    : null;

  const groupId = row.parentRecipeId ?? row.id;
  const variants = db
    .select({
      id: recipes.id,
      title: recipes.title,
      label: recipeVariants.label,
    })
    .from(recipeVariants)
    .innerJoin(recipes, eq(recipeVariants.recipeId, recipes.id))
    .where(eq(recipeVariants.parentRecipeId, groupId))
    .orderBy(asc(recipeVariants.createdAt))
    .all();

  return {
    ...row,
    ingredients: ingredientRows,
    steps: stepRows,
    tags: tagRows,
    parent,
    variants,
  };
}

export function countRecipes(): number {
  const db = getDb();
  return db.select({ total: count() }).from(recipes).get()?.total ?? 0;
}

export function createRecipe(
  input: RecipeInput,
  options: CreateRecipeOptions = {},
): string {
  const parsed = normalizeInput(RecipeInputSchema.parse(input));
  const db = getDb();
  const id = randomUUID();
  const now = options.createdAt ?? new Date();

  db.transaction((tx) => {
    tx.insert(recipes)
      .values({
        id,
        title: parsed.title,
        description: parsed.description,
        sourceType: parsed.sourceType,
        sourceUrl: parsed.sourceUrl,
        sourceName: options.sourceName ?? parsed.sourceName,
        videoUrl: parsed.videoUrl,
        imagePath: options.imagePath ?? null,
        imageThumbPath: options.imageThumbPath ?? null,
        servings: parsed.servings,
        servingLabel: parsed.servingLabel,
        prepMinutes: parsed.prepMinutes,
        cookMinutes: parsed.cookMinutes,
        totalMinutes: parsed.totalMinutes,
        cuisine: parsed.cuisine,
        mealType: parsed.mealType,
        difficulty: parsed.difficulty,
        notes: parsed.notes,
        rating: parsed.rating,
        calories: parsed.calories,
        proteinG: parsed.proteinG,
        carbsG: parsed.carbsG,
        fatG: parsed.fatG,
        nutritionSource: parsed.nutritionSource,
        parentRecipeId: parsed.parentRecipeId,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    insertChildren(tx, id, parsed);
  });

  return id;
}

/** Reconstructs the request-shaped recipe from persisted rows. */
export function recipeToInput(recipe: RecipeDetail): RecipeInput {
  return RecipeInputSchema.parse({
    title: recipe.title,
    description: recipe.description,
    sourceType: recipe.sourceType,
    sourceUrl: recipe.sourceUrl,
    sourceName: recipe.sourceName,
    videoUrl: recipe.videoUrl,
    servings: recipe.servings,
    servingLabel: recipe.servingLabel,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    totalMinutes: recipe.totalMinutes,
    cuisine: recipe.cuisine,
    mealType: recipe.mealType,
    difficulty: recipe.difficulty,
    notes: recipe.notes,
    rating: recipe.rating,
    calories: recipe.calories,
    proteinG: recipe.proteinG,
    carbsG: recipe.carbsG,
    fatG: recipe.fatG,
    nutritionSource: recipe.nutritionSource,
    parentRecipeId: recipe.parentRecipeId,
    tags: recipe.tags.map((tag) => ({ name: tag.name, category: tag.category })),
    ingredients: recipe.ingredients.map((ingredient) => ({
      amountNumeric: ingredient.amountNumeric,
      amountMax: ingredient.amountMax,
      unit: ingredient.unit,
      item: ingredient.item,
      prepNote: ingredient.prepNote,
      groupName: ingredient.groupName,
      rawText: ingredient.rawText,
      optional: ingredient.optional,
      amountEstimated: ingredient.amountEstimated,
    })),
    steps: recipe.steps.map((step) => ({
      instruction: step.instruction,
      groupName: step.groupName,
      timerSeconds: step.timerSeconds,
    })),
  });
}

export interface CreateVariantOptions {
  label: string;
  aiPrompt?: string | null;
}

/**
 * Saves an AI fork as a full recipe copy and links it to the original recipe
 * group. Caller must pass an already-validated recipe input.
 */
export function createVariant(
  parentId: string,
  input: RecipeInput,
  options: CreateVariantOptions,
): string | null {
  const db = getDb();
  const parent = db.select().from(recipes).where(eq(recipes.id, parentId)).get();
  if (!parent) return null;

  const groupId = parent.parentRecipeId ?? parent.id;
  const parsed = normalizeInput(
    RecipeInputSchema.parse({
      ...input,
      sourceType: "ai_fork",
      sourceUrl: input.sourceUrl ?? parent.sourceUrl,
      sourceName: input.sourceName ?? parent.sourceName,
      videoUrl: input.videoUrl ?? parent.videoUrl,
      parentRecipeId: groupId,
    }),
  );
  const id = randomUUID();
  const now = new Date();

  db.transaction((tx) => {
    tx.insert(recipes)
      .values({
        id,
        title: parsed.title,
        description: parsed.description,
        sourceType: parsed.sourceType,
        sourceUrl: parsed.sourceUrl,
        sourceName: parsed.sourceName,
        videoUrl: parsed.videoUrl,
        imagePath: parent.imagePath,
        imageThumbPath: parent.imageThumbPath,
        servings: parsed.servings,
        servingLabel: parsed.servingLabel,
        prepMinutes: parsed.prepMinutes,
        cookMinutes: parsed.cookMinutes,
        totalMinutes: parsed.totalMinutes,
        cuisine: parsed.cuisine,
        mealType: parsed.mealType,
        difficulty: parsed.difficulty,
        notes: parsed.notes,
        rating: parsed.rating,
        calories: parsed.calories,
        proteinG: parsed.proteinG,
        carbsG: parsed.carbsG,
        fatG: parsed.fatG,
        nutritionSource: parsed.nutritionSource,
        parentRecipeId: groupId,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    insertChildren(tx, id, parsed);

    tx.insert(recipeVariants)
      .values({
        id: randomUUID(),
        parentRecipeId: groupId,
        recipeId: id,
        label: options.label.trim().slice(0, 80),
        aiPrompt: options.aiPrompt?.trim().slice(0, 2000) ?? null,
        createdAt: now,
      })
      .run();
  });

  return id;
}

export interface RecipeIngredientCatalogEntry {
  id: string;
  title: string;
  servings: number;
  servingLabel: string;
  tags: string[];
  ingredients: string[];
}

/** Title + ingredient catalog used by Smart Fridge Search. */
export function listRecipeIngredientCatalog(): RecipeIngredientCatalogEntry[] {
  const db = getDb();
  const recipeRows = db
    .select({
      id: recipes.id,
      title: recipes.title,
      servings: recipes.servings,
      servingLabel: recipes.servingLabel,
    })
    .from(recipes)
    .orderBy(desc(recipes.updatedAt))
    .all();
  if (recipeRows.length === 0) return [];

  const ids = recipeRows.map((row) => row.id);
  const ingredientRows = db
    .select({
      recipeId: ingredients.recipeId,
      rawText: ingredients.rawText,
      item: ingredients.item,
      unit: ingredients.unit,
      amountNumeric: ingredients.amountNumeric,
    })
    .from(ingredients)
    .where(inArray(ingredients.recipeId, ids))
    .orderBy(asc(ingredients.position))
    .all();
  const tagRows = db
    .select({ recipeId: tags.recipeId, name: tags.name })
    .from(tags)
    .where(inArray(tags.recipeId, ids))
    .orderBy(asc(tags.name))
    .all();

  const ingredientsByRecipe = new Map<string, string[]>();
  for (const row of ingredientRows) {
    const list = ingredientsByRecipe.get(row.recipeId) ?? [];
    list.push(row.item);
    ingredientsByRecipe.set(row.recipeId, list);
  }

  const tagsByRecipe = new Map<string, string[]>();
  for (const row of tagRows) {
    const list = tagsByRecipe.get(row.recipeId) ?? [];
    list.push(row.name);
    tagsByRecipe.set(row.recipeId, list);
  }

  return recipeRows.map((row) => ({
    ...row,
    tags: tagsByRecipe.get(row.id) ?? [],
    ingredients: ingredientsByRecipe.get(row.id) ?? [],
  }));
}


export function updateRecipe(id: string, input: RecipeInput): boolean {
  const parsed = normalizeInput(RecipeInputSchema.parse(input));
  const db = getDb();
  const existing = db.select({ id: recipes.id }).from(recipes).where(eq(recipes.id, id)).get();
  if (!existing) return false;

  db.transaction((tx) => {
    tx.update(recipes)
      .set({
        title: parsed.title,
        description: parsed.description,
        sourceType: parsed.sourceType,
        sourceUrl: parsed.sourceUrl,
        sourceName: parsed.sourceName,
        videoUrl: parsed.videoUrl,
        servings: parsed.servings,
        servingLabel: parsed.servingLabel,
        prepMinutes: parsed.prepMinutes,
        cookMinutes: parsed.cookMinutes,
        totalMinutes: parsed.totalMinutes,
        cuisine: parsed.cuisine,
        mealType: parsed.mealType,
        difficulty: parsed.difficulty,
        notes: parsed.notes,
        rating: parsed.rating,
        calories: parsed.calories,
        proteinG: parsed.proteinG,
        carbsG: parsed.carbsG,
        fatG: parsed.fatG,
        nutritionSource: parsed.nutritionSource,
        parentRecipeId: parsed.parentRecipeId,
        updatedAt: new Date(),
      })
      .where(eq(recipes.id, id))
      .run();

    tx.delete(ingredients).where(eq(ingredients.recipeId, id)).run();
    tx.delete(steps).where(eq(steps.recipeId, id)).run();
    tx.delete(tags).where(eq(tags.recipeId, id)).run();

    insertChildren(tx, id, parsed);
  });

  return true;
}

export interface RecipeImage {
  imagePath: string | null;
  imageThumbPath: string | null;
}

export function getRecipeImage(id: string): RecipeImage | null {
  const db = getDb();
  return (
    db
      .select({
        imagePath: recipes.imagePath,
        imageThumbPath: recipes.imageThumbPath,
      })
      .from(recipes)
      .where(eq(recipes.id, id))
      .get() ?? null
  );
}

export function updateRecipeImage(id: string, image: RecipeImage): boolean {
  const db = getDb();
  const result = db
    .update(recipes)
    .set({
      imagePath: image.imagePath,
      imageThumbPath: image.imageThumbPath,
      updatedAt: new Date(),
    })
    .where(eq(recipes.id, id))
    .run();
  return result.changes > 0;
}

/** True when any recipe (including variants) still uses this image file. */
export function isRecipeImageReferenced(filename: string): boolean {
  const db = getDb();
  const row = db
    .select({ id: recipes.id })
    .from(recipes)
    .where(or(eq(recipes.imagePath, filename), eq(recipes.imageThumbPath, filename)))
    .get();
  return Boolean(row);
}

export function updateRecipeMeta(
  id: string,
  patch: { notes?: string | null; rating?: number | null },
): boolean {
  const parsed = RecipeMetaPatchSchema.parse(patch);
  const db = getDb();
  const values: {
    updatedAt: Date;
    notes?: string | null;
    rating?: number | null;
  } = { updatedAt: new Date() };
  if (parsed.notes !== undefined) values.notes = parsed.notes;
  if (parsed.rating !== undefined) values.rating = parsed.rating;

  const result = db.update(recipes).set(values).where(eq(recipes.id, id)).run();
  return result.changes > 0;
}

export function deleteRecipe(id: string): boolean {
  const db = getDb();
  const result = db.delete(recipes).where(eq(recipes.id, id)).run();
  return result.changes > 0;
}
