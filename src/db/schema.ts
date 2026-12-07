import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import {
  DIFFICULTIES,
  NUTRITION_SOURCES,
  SOURCE_TYPES,
  TAG_CATEGORIES,
} from "../lib/schemas/recipe";

/**
 * Persistence source of truth.
 *
 * Shared enums come from `src/lib/schemas/recipe.ts`; never redeclare them here.
 * Run `npm run db:generate` after every change and commit the generated SQL.
 */

export const recipes = sqliteTable(
  "recipes",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    sourceType: text("source_type", { enum: SOURCE_TYPES })
      .notNull()
      .default("manual"),
    sourceUrl: text("source_url"),
    sourceName: text("source_name"),
    videoUrl: text("video_url"),
    imagePath: text("image_path"),
    imageThumbPath: text("image_thumb_path"),
    servings: real("servings").notNull().default(2),
    servingLabel: text("serving_label").notNull().default("servings"),
    prepMinutes: integer("prep_minutes"),
    cookMinutes: integer("cook_minutes"),
    totalMinutes: integer("total_minutes"),
    cuisine: text("cuisine"),
    mealType: text("meal_type"),
    difficulty: text("difficulty", { enum: DIFFICULTIES }),
    notes: text("notes"),
    rating: integer("rating"),
    calories: real("calories"),
    proteinG: real("protein_g"),
    carbsG: real("carbs_g"),
    fatG: real("fat_g"),
    nutritionSource: text("nutrition_source", { enum: NUTRITION_SOURCES }),
    parentRecipeId: text("parent_recipe_id").references(
      (): AnySQLiteColumn => recipes.id,
      { onDelete: "set null" },
    ),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("recipes_updated_at_idx").on(table.updatedAt),
    index("recipes_parent_idx").on(table.parentRecipeId),
    index("recipes_source_type_idx").on(table.sourceType),
  ],
);

export const ingredients = sqliteTable(
  "ingredients",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    groupName: text("group_name"),
    amountNumeric: real("amount_numeric"),
    amountMax: real("amount_max"),
    unit: text("unit"),
    item: text("item").notNull(),
    prepNote: text("prep_note"),
    rawText: text("raw_text"),
    optional: integer("optional", { mode: "boolean" })
      .notNull()
      .default(false),
    amountEstimated: integer("amount_estimated", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [index("ingredients_recipe_idx").on(table.recipeId)],
);

export const steps = sqliteTable(
  "steps",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    groupName: text("group_name"),
    instruction: text("instruction").notNull(),
    timerSeconds: integer("timer_seconds"),
  },
  (table) => [index("steps_recipe_idx").on(table.recipeId)],
);

export const tags = sqliteTable(
  "tags",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", { enum: TAG_CATEGORIES })
      .notNull()
      .default("other"),
  },
  (table) => [
    index("tags_recipe_idx").on(table.recipeId),
    index("tags_name_idx").on(table.name),
    uniqueIndex("tags_recipe_name_unique").on(table.recipeId, table.name),
  ],
);

export const recipeVariants = sqliteTable(
  "recipe_variants",
  {
    id: text("id").primaryKey(),
    parentRecipeId: text("parent_recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    aiPrompt: text("ai_prompt"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("recipe_variants_parent_idx").on(table.parentRecipeId),
    uniqueIndex("recipe_variants_recipe_unique").on(table.recipeId),
  ],
);

export type RecipeRow = typeof recipes.$inferSelect;
export type NewRecipeRow = typeof recipes.$inferInsert;
export type IngredientRow = typeof ingredients.$inferSelect;
export type NewIngredientRow = typeof ingredients.$inferInsert;
export type StepRow = typeof steps.$inferSelect;
export type NewStepRow = typeof steps.$inferInsert;
export type TagRow = typeof tags.$inferSelect;
export type NewTagRow = typeof tags.$inferInsert;
export type RecipeVariantRow = typeof recipeVariants.$inferSelect;
export type NewRecipeVariantRow = typeof recipeVariants.$inferInsert;
