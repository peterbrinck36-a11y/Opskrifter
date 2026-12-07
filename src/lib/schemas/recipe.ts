import { z } from "zod";

import { MAX_RECIPE_TAGS, normalizeTagList } from "@/lib/tags";

/**
 * Domain contract for every recipe entering the system.
 *
 * This file is the single source of truth for request bodies, AI output shapes
 * and shared enums. `src/db/schema.ts` imports the enums from here; this file
 * must never import database code so it stays safe for client components.
 */

export const SOURCE_TYPES = [
  "url",
  "photo",
  "pdf",
  "youtube",
  "manual",
  "ai_fork",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const TAG_CATEGORIES = [
  "cuisine",
  "meal",
  "diet",
  "method",
  "other",
] as const;
export type TagCategory = (typeof TAG_CATEGORIES)[number];

export const NUTRITION_SOURCES = ["ai", "manual"] as const;
export type NutritionSource = (typeof NUTRITION_SOURCES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const HttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be an http(s) URL");

const NullableHttpUrl = z
  .union([z.literal(""), HttpUrlSchema, z.null()])
  .transform((value) => (value ? value : null))
  .default(null);

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .default(null)
    .transform((value) => (value ? value : null));

const nullableNumber = (max: number, decimals = true) =>
  (decimals ? z.number().finite() : z.number().int())
    .min(0)
    .max(max)
    .nullable()
    .default(null);

export const IngredientInputSchema = z
  .object({
    amountNumeric: z
      .number()
      .finite()
      .nonnegative()
      .max(1_000_000)
      .nullable()
      .default(null),
    amountMax: z
      .number()
      .finite()
      .nonnegative()
      .max(1_000_000)
      .nullable()
      .default(null),
    unit: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .default(null)
      .transform((value) => (value ? value : null)),
    item: z.string().trim().min(1, "Ingredient name is required").max(200),
    prepNote: nullableText(200),
    groupName: nullableText(80),
    rawText: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .default(null)
      .transform((value) => (value ? value : null)),
    optional: z.boolean().default(false),
    /**
     * True when the amount was suggested by AI because the source never stated
     * one (common for spoken YouTube recipes). Displayed as `ca.` and cleared
     * as soon as a human types a real amount.
     */
    amountEstimated: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (
      value.amountNumeric !== null &&
      value.amountMax !== null &&
      value.amountMax < value.amountNumeric
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["amountMax"],
        message: "Maximum amount must be greater than or equal to the minimum",
      });
    }
  });

export type IngredientInput = z.infer<typeof IngredientInputSchema>;

export const StepInputSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(1, "Step instruction is required")
    .max(5000),
  groupName: nullableText(80),
  timerSeconds: z
    .number()
    .int()
    .positive()
    .max(86_400)
    .nullable()
    .default(null),
});

export type StepInput = z.infer<typeof StepInputSchema>;

export const TagInputSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required").max(40),
  category: z.enum(TAG_CATEGORIES).default("other"),
});

export type TagInput = z.infer<typeof TagInputSchema>;

export const NutritionInputSchema = z.object({
  calories: nullableNumber(100_000),
  proteinG: nullableNumber(10_000),
  carbsG: nullableNumber(10_000),
  fatG: nullableNumber(10_000),
});

export type NutritionInput = z.infer<typeof NutritionInputSchema>;

export const RecipeInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: nullableText(2000),
  sourceType: z.enum(SOURCE_TYPES).default("manual"),
  sourceUrl: NullableHttpUrl,
  sourceName: nullableText(200),
  videoUrl: NullableHttpUrl,
  servings: z.number().positive().max(1000).default(2),
  servingLabel: z.string().trim().min(1).max(40).default("servings"),
  prepMinutes: nullableNumber(10_000, false),
  cookMinutes: nullableNumber(10_000, false),
  totalMinutes: nullableNumber(10_000, false),
  cuisine: nullableText(80),
  mealType: nullableText(80),
  difficulty: z.enum(DIFFICULTIES).nullable().default(null),
  notes: nullableText(10_000),
  rating: z.number().int().min(1).max(5).nullable().default(null),
  calories: nullableNumber(100_000),
  proteinG: nullableNumber(10_000),
  carbsG: nullableNumber(10_000),
  fatG: nullableNumber(10_000),
  nutritionSource: z.enum(NUTRITION_SOURCES).nullable().default(null),
  parentRecipeId: z.uuid().nullable().default(null),
  tags: z
    .array(TagInputSchema)
    .max(MAX_RECIPE_TAGS)
    .default([])
    .transform((tags) => normalizeTagList(tags, { max: MAX_RECIPE_TAGS })),
  ingredients: z
    .array(IngredientInputSchema)
    .min(1, "Add at least one ingredient")
    .max(200),
  steps: z.array(StepInputSchema).min(1, "Add at least one step").max(200),
});

export type RecipeInput = z.infer<typeof RecipeInputSchema>;

/**
 * A draft produced by an importer. The server adds source metadata before
 * persistence; importers only need to fill the recipe itself.
 */
export const RecipeDraftSchema = RecipeInputSchema.partial({
  sourceType: true,
  sourceUrl: true,
  sourceName: true,
  videoUrl: true,
  servings: true,
  servingLabel: true,
  difficulty: true,
  rating: true,
  nutritionSource: true,
  parentRecipeId: true,
  tags: true,
}).extend({
  ingredients: z.array(IngredientInputSchema).min(1).max(200),
  steps: z.array(StepInputSchema).min(1).max(200),
});

export type RecipeDraft = z.infer<typeof RecipeDraftSchema>;

export const RecipeSearchSchema = z.object({
  q: z.string().trim().max(200).default(""),
  tag: z.string().trim().max(40).default(""),
});

export type RecipeSearch = z.infer<typeof RecipeSearchSchema>;

export const RecipeMetaPatchSchema = z
  .object({
    notes: nullableText(10_000),
    rating: z.number().int().min(1).max(5).nullable(),
  })
  .partial();

/**
 * AI enrichment used after import when the source did not supply tags,
 * cuisine/meal metadata or nutrition. Merged into the normalized draft.
 */
export const RecipeEnrichmentSchema = z.object({
  tags: z
    .array(TagInputSchema)
    .max(MAX_RECIPE_TAGS)
    .default([])
    .transform((tags) => normalizeTagList(tags, { max: MAX_RECIPE_TAGS })),
  cuisine: nullableText(80),
  mealType: nullableText(80),
  difficulty: z.enum(DIFFICULTIES).nullable().default(null),
  prepMinutes: nullableNumber(10_000, false),
  cookMinutes: nullableNumber(10_000, false),
  totalMinutes: nullableNumber(10_000, false),
  calories: nullableNumber(100_000),
  proteinG: nullableNumber(10_000),
  carbsG: nullableNumber(10_000),
  fatG: nullableNumber(10_000),
});

export type RecipeEnrichment = z.infer<typeof RecipeEnrichmentSchema>;

/**
 * Amounts suggested for ingredients whose quantity the source never states,
 * keyed by the ingredient's position in the draft.
 */
export const RecipeAmountEstimatesSchema = z.object({
  amounts: z
    .array(
      z.object({
        index: z.number().int().min(0).max(199),
        amountNumeric: z.number().finite().positive().max(10_000),
        amountMax: z.number().finite().positive().max(10_000).nullable().default(null),
        unit: nullableText(40),
      }),
    )
    .max(200)
    .default([]),
});

export type RecipeAmountEstimates = z.infer<typeof RecipeAmountEstimatesSchema>;

/**
 * Full modified recipe plus a human-readable change list for the review step.
 * Saving is a separate call so the user can inspect the proposal first.
 */
export const RecipeModificationSchema = RecipeDraftSchema.extend({
  ingredients: z.array(IngredientInputSchema).min(1).max(200),
  steps: z.array(StepInputSchema).min(1).max(200),
  changes: z.array(z.string().trim().min(1).max(300)).min(1).max(20),
});

export type RecipeModification = z.infer<typeof RecipeModificationSchema>;

export const FridgeRequestSchema = z.object({
  ingredients: z.string().trim().min(2, "Tell us what you have").max(2000),
});

export type FridgeRequest = z.infer<typeof FridgeRequestSchema>;

export const FridgeMatchSchema = z.object({
  recipeId: z.uuid(),
  score: z.number().min(0).max(100),
  matchedIngredients: z.array(z.string().trim().min(1).max(160)).max(40).default([]),
  missingIngredients: z.array(z.string().trim().min(1).max(160)).max(40).default([]),
  reason: z.string().trim().max(500).nullable().default(null),
});

export const FridgeResultSchema = z.object({
  summary: z.string().trim().max(1000).nullable().default(null),
  results: z.array(FridgeMatchSchema).max(20).default([]),
});

export type FridgeMatch = z.infer<typeof FridgeMatchSchema>;
export type FridgeResult = z.infer<typeof FridgeResultSchema>;
