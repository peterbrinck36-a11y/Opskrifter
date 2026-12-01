import {
  DIFFICULTIES,
  RecipeInputSchema,
  TAG_CATEGORIES,
  type Difficulty,
  type IngredientInput,
  type RecipeDraft,
  type TagCategory,
  type TagInput,
} from "@/lib/schemas/recipe";
import {
  convertQuantity,
  convertTemperaturesInText,
  normalizeUnit,
  normalizeUnitsInText,
  UNITS,
} from "@/lib/units";

import { ImportError } from "./errors";

const UNICODE_FRACTIONS: Record<string, string> = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅐": "1/7",
  "⅑": "1/9",
  "⅒": "1/10",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅕": "1/5",
  "⅖": "2/5",
  "⅗": "3/5",
  "⅘": "4/5",
  "⅙": "1/6",
  "⅚": "5/6",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

const UNIT_ALIASES = Array.from(
  new Set(
    Object.values(UNITS).flatMap((definition) => [
      ...definition.aliases,
      definition.key,
      definition.one,
      definition.many,
    ]),
  ),
)
  .map((alias) => alias.trim().toLowerCase())
  .filter((alias) => alias.length > 0)
  .sort((a, b) => b.length - a.length);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeFractionText(input: string): string {
  return input
    .replace(/[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (match) => ` ${UNICODE_FRACTIONS[match] ?? match} `)
    .replace(/(\d)\s*([¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, (_, whole, fraction) => {
      return `${whole} ${UNICODE_FRACTIONS[fraction] ?? fraction}`;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function parseAmountToken(token: string): number | null {
  const cleaned = token.trim().replace(/,/g, ".");
  if (!cleaned) return null;
  const mixed = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (!denominator) return null;
    return Number(mixed[1]) + Number(mixed[2]) / denominator;
  }
  const fraction = cleaned.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return Number(fraction[1]) / denominator;
  }
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function matchUnit(text: string): { unit: string; rest: string } | null {
  for (const alias of UNIT_ALIASES) {
    const pattern = new RegExp(`^${escapeRegex(alias)}(?=\\s|$|[.,;:])`, "i");
    if (pattern.test(text)) {
      const rest = text.slice(alias.length).replace(/^[.,;:]\s*/, "").trim();
      return { unit: normalizeUnit(alias) ?? alias, rest };
    }
  }
  return null;
}

function splitPrepNote(text: string): { item: string; prepNote: string | null } {
  const trailing: string[] = [];
  let remainder = text;

  const parenthetical = /\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = parenthetical.exec(remainder)) !== null) {
    if (match[1].trim()) trailing.push(match[1].trim());
  }
  remainder = remainder.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();

  const comma = remainder.indexOf(",");
  let item = remainder;
  if (comma !== -1) {
    item = remainder.slice(0, comma).trim();
    const note = remainder.slice(comma + 1).trim();
    if (note) trailing.unshift(note);
  }

  return {
    item: item.replace(/\s+/g, " ").trim(),
    prepNote: trailing.length > 0 ? trailing.join(", ") : null,
  };
}

export interface ParsedIngredient {
  amountNumeric: number | null;
  amountMax: number | null;
  unit: string | null;
  item: string;
  prepNote: string | null;
  rawText: string;
}

/**
 * Deterministic parser for a single ingredient line. Handles ranges, mixed
 * numbers, unicode fractions, Danish and US unit aliases, optional markers and
 * trailing preparation notes.
 */
export function parseIngredientLine(line: string): ParsedIngredient {
  const original = line.trim();
  let text = normalizeFractionText(
    original
      .replace(/^[\s\-–—•*·]+/, "")
      .replace(/^\[[ xX]?\]\s*/, "")
      .replace(/^\d+[.)]\s+/, ""),
  );

  let amountNumeric: number | null = null;
  let amountMax: number | null = null;

  const amountPattern =
    /^(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+)\s*(?:(?:-|–|—|\bto\b)\s*(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+))?\s*/i;
  const amountMatch = text.match(amountPattern);
  if (amountMatch) {
    amountNumeric = parseAmountToken(amountMatch[1]);
    amountMax = amountMatch[2] ? parseAmountToken(amountMatch[2]) : null;
    text = text.slice(amountMatch[0].length).trim();
  }

  let unit: string | null = null;
  const unitMatch = matchUnit(text);
  if (unitMatch) {
    unit = unitMatch.unit;
    text = unitMatch.rest;
  }

  text = text.replace(/^of\s+/i, "").trim();

  const taste = /\b(?:to taste|as needed|efter smag|smag til)\b/i;
  if (taste.test(text)) {
    text = text.replace(taste, "").replace(/[,\s]+$/, "").trim();
    unit = "to_taste";
    amountNumeric = null;
    amountMax = null;
  }

  let { item, prepNote } = splitPrepNote(text);
  if (!item) {
    item = original;
    prepNote = null;
  }

  const optional = /\boptional\b/i.test(original);
  if (optional && prepNote) {
    prepNote = prepNote.replace(/\boptional\b[,\s]*/i, "").trim() || null;
  }

  if (!unit && /^pinch\b/i.test(item)) {
    unit = "pinch";
    item = item.replace(/^pinch(?:es)?\s*/i, "").trim();
  }

  return {
    amountNumeric,
    amountMax,
    unit,
    item: item || original,
    prepNote,
    rawText: original,
  };
}

function roundAmount(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Convert an imported ingredient to the Danish display standard. */
export function toDanishIngredient(ingredient: IngredientInput): IngredientInput {
  const unit = normalizeUnit(ingredient.unit) ?? ingredient.unit;
  if (ingredient.amountNumeric === null || !unit) {
    return {
      ...ingredient,
      unit: unit === "to_taste" ? "to_taste" : unit,
      rawText: ingredient.rawText ?? null,
    };
  }

  const converted = convertQuantity(ingredient.amountNumeric, unit, ingredient.item, "metric");
  const convertedMax =
    ingredient.amountMax === null
      ? null
      : convertQuantity(ingredient.amountMax, unit, ingredient.item, "metric");

  return {
    ...ingredient,
    amountNumeric: roundAmount(converted.amount),
    amountMax: convertedMax ? roundAmount(convertedMax.amount) : null,
    unit: converted.unit,
    rawText: ingredient.rawText ?? null,
  };
}

export function ingredientFromLine(line: string): IngredientInput {
  const parsed = parseIngredientLine(line);
  return toDanishIngredient({
    amountNumeric: parsed.amountNumeric,
    amountMax: parsed.amountMax,
    unit: parsed.unit,
    item: parsed.item,
    prepNote: parsed.prepNote,
    groupName: null,
    rawText: parsed.rawText,
    optional: /\boptional\b/i.test(line),
  });
}

export function parseMinutes(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  if (typeof value !== "string") return null;
  const iso = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (iso) {
    const minutes =
      Number(iso[1] ?? 0) * 1440 +
      Number(iso[2] ?? 0) * 60 +
      Number(iso[3] ?? 0) +
      Number(iso[4] ?? 0) / 60;
    return Math.round(minutes);
  }
  const hours = value.match(/(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|timer|t)\b/i);
  const minutes = value.match(/(\d+(?:[.,]\d+)?)\s*(?:minutes?|mins?|minutter|min)\b/i);
  const total =
    (hours ? Number(hours[1].replace(",", ".")) * 60 : 0) +
    (minutes ? Number(minutes[1].replace(",", ".")) : 0);
  return total > 0 ? Math.round(total) : null;
}

export function parseYield(value: unknown): { servings: number; servingLabel: string } {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return { servings: value, servingLabel: "servings" };
  }
  const text = Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "");
  const match = text.match(/(\d+(?:[.,]\d+)?)/);
  const servings = match ? Number(match[1].replace(",", ".")) : 4;
  const labelMatch = text.match(/\b(cookies|bars|slices|portions|servings|people|cakes|muffins)\b/i);
  return {
    servings: servings > 0 && servings <= 1000 ? servings : 4,
    servingLabel: labelMatch?.[1]?.toLowerCase() ?? "servings",
  };
}

export function parseNutritionNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value);
  if (typeof value !== "string") return null;
  const match = value.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

const CUISINE_WORDS = [
  "italian",
  "french",
  "mexican",
  "indian",
  "thai",
  "japanese",
  "chinese",
  "korean",
  "greek",
  "spanish",
  "middle eastern",
  "mediterranean",
  "american",
  "british",
  "nordic",
  "danish",
  "asian",
  "african",
];

const MEAL_WORDS = [
  "breakfast",
  "brunch",
  "lunch",
  "dinner",
  "dessert",
  "snack",
  "side",
  "starter",
  "appetizer",
  "drink",
  "baking",
];

const DIET_WORDS = [
  "vegetarian",
  "vegan",
  "gluten-free",
  "gluten free",
  "dairy-free",
  "dairy free",
  "pescatarian",
  "low-carb",
  "low carb",
  "keto",
  "healthy",
];

const METHOD_WORDS = [
  "air fryer",
  "slow cooker",
  "instant pot",
  "pressure cooker",
  "grilled",
  "baked",
  "roasted",
  "no-bake",
  "one-pot",
  "sheet pan",
  "stovetop",
];

export function inferTagCategory(name: string): TagCategory {
  const lower = name.toLowerCase();
  if (CUISINE_WORDS.some((word) => lower.includes(word))) return "cuisine";
  if (MEAL_WORDS.some((word) => lower.includes(word))) return "meal";
  if (DIET_WORDS.some((word) => lower.includes(word))) return "diet";
  if (METHOD_WORDS.some((word) => lower.includes(word))) return "method";
  return "other";
}

function normalizeTagName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 40);
  return name || null;
}

export function normalizeTags(value: unknown): TagInput[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const output: TagInput[] = [];
  for (const entry of value) {
    const rawName =
      typeof entry === "string"
        ? entry
        : entry && typeof entry === "object"
          ? (entry as { name?: unknown }).name
          : null;
    if (typeof rawName !== "string") continue;
    const rawCategory =
      entry && typeof entry === "object"
        ? (entry as { category?: unknown }).category
        : null;
    const category =
      typeof rawCategory === "string" && TAG_CATEGORIES.includes(rawCategory as TagCategory)
        ? (rawCategory as TagCategory)
        : null;

    for (const part of rawName.split(/[,;]/)) {
      const name = normalizeTagName(part);
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      output.push({ name, category: category ?? inferTagCategory(name) });
      if (output.length >= 30) return output;
    }
  }
  return output;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function coerceNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
    if (normalized) {
      const parsed = Number(normalized[0]);
      return Number.isFinite(parsed) ? parsed : null;
    }
  }
  return null;
}

function coerceText(value: unknown, max = 5000): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\r/g, "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

function normalizeIngredientEntry(entry: unknown): IngredientInput | null {
  if (typeof entry === "string") {
    const text = entry.trim();
    return text ? ingredientFromLine(text) : null;
  }
  const record = asRecord(entry);
  if (!record) return null;

  const item =
    coerceText(record.item ?? record.name ?? record.ingredient, 200) ??
    coerceText(record.text, 200);
  if (!item) return null;

  const amount =
    coerceNumber(record.amountNumeric ?? record.amount ?? record.quantity) ?? null;
  const amountMax = coerceNumber(record.amountMax ?? record.maxAmount ?? record.amount_max);
  const unit = coerceText(record.unit, 40);
  const prepNote = coerceText(record.prepNote ?? record.prep ?? record.notes, 200);
  const groupName = coerceText(record.groupName ?? record.group, 80);

  return toDanishIngredient({
    amountNumeric: amount === null ? null : Math.max(0, amount),
    amountMax:
      amountMax === null || (amount !== null && amountMax < amount)
        ? null
        : Math.max(0, amountMax),
    unit,
    item,
    prepNote,
    groupName,
    rawText: coerceText(record.rawText ?? record.raw, 500),
    optional: record.optional === true,
  });
}

function normalizeStepEntry(entry: unknown): { instruction: string; groupName: string | null } | null {
  if (typeof entry === "string") {
    const instruction = coerceText(entry, 5000);
    return instruction ? { instruction, groupName: null } : null;
  }
  const record = asRecord(entry);
  if (!record) return null;
  const instruction = coerceText(
    record.instruction ?? record.text ?? record.step ?? record.description,
    5000,
  );
  if (!instruction) return null;
  return {
    instruction,
    groupName: coerceText(record.groupName ?? record.group, 80),
  };
}

function splitStepText(text: string): string[] {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  return lines;
}

export interface NormalizeDraftOptions {
  sourceType?: "url" | "photo" | "pdf" | "youtube" | "manual" | "ai_fork";
  sourceUrl?: string | null;
  sourceName?: string | null;
  videoUrl?: string | null;
  fallbackTitle?: string | null;
  nutritionSource?: "ai" | "manual" | null;
}

/**
 * Coerce an AI/JSON-LD draft into the strict RecipeInput contract. Numeric
 * strings, string-only ingredient lines, string steps, tag arrays and US units
 * are all normalized before Zod validation.
 */
export function normalizeDraft(raw: unknown, options: NormalizeDraftOptions = {}): RecipeDraft {
  const record = asRecord(raw);
  if (!record) {
    throw new ImportError("NO_RECIPE_FOUND", "The extracted recipe was empty");
  }

  const title =
    coerceText(record.title ?? record.name, 200) ??
    coerceText(options.fallbackTitle, 200) ??
    "Imported recipe";

  const rawIngredients = Array.isArray(record.ingredients) ? record.ingredients : [];
  const ingredients = rawIngredients
    .map(normalizeIngredientEntry)
    .filter((entry): entry is IngredientInput => entry !== null)
    .slice(0, 200);

  if (ingredients.length === 0) {
    throw new ImportError(
      "NO_RECIPE_FOUND",
      "No ingredients could be found. The page may not contain a recipe.",
    );
  }

  const rawSteps = Array.isArray(record.steps) ? record.steps : [];
  let steps = rawSteps
    .map(normalizeStepEntry)
    .filter((entry): entry is { instruction: string; groupName: string | null } => entry !== null);

  if (steps.length === 0 && typeof record.instructions === "string") {
    steps = splitStepText(record.instructions).map((instruction) => ({
      instruction,
      groupName: null,
    }));
  }
  if (steps.length === 0 && typeof record.steps === "string") {
    steps = splitStepText(record.steps).map((instruction) => ({
      instruction,
      groupName: null,
    }));
  }
  if (steps.length === 0) {
    throw new ImportError(
      "NO_RECIPE_FOUND",
      "No cooking steps could be found. The page may not contain a recipe.",
    );
  }

  const nutritionValues = [
    record.calories,
    record.proteinG,
    record.carbsG,
    record.fatG,
  ].map((value) => coerceNumber(value));
  const hasNutrition = nutritionValues.some((value) => value !== null);
  const requestedNutritionSource =
    options.nutritionSource ??
    (record.nutritionSource === "ai" || record.nutritionSource === "manual"
      ? record.nutritionSource
      : null);

  const servings = parseYield(record.servings ?? record.recipeYield ?? record.yield);
  const prepMinutes = parseMinutes(record.prepMinutes ?? record.prepTime);
  const cookMinutes = parseMinutes(record.cookMinutes ?? record.cookTime);
  const totalMinutes = parseMinutes(record.totalMinutes ?? record.totalTime);

  const tags = normalizeTags(record.tags);
  const cuisine = coerceText(record.cuisine, 80);
  if (cuisine && !tags.some((tag) => tag.name.toLowerCase() === cuisine.toLowerCase())) {
    tags.push({ name: cuisine, category: "cuisine" });
  }
  const mealType = coerceText(record.mealType, 80);
  if (mealType && !tags.some((tag) => tag.name.toLowerCase() === mealType.toLowerCase())) {
    tags.push({ name: mealType, category: "meal" });
  }

  const difficulty: Difficulty | null =
    typeof record.difficulty === "string" &&
    DIFFICULTIES.includes(record.difficulty as Difficulty)
      ? (record.difficulty as Difficulty)
      : null;

  const candidate = {
    title,
    description: coerceText(record.description, 2000),
    sourceType: options.sourceType ?? "url",
    sourceUrl: options.sourceUrl ?? null,
    sourceName: options.sourceName ?? coerceText(record.sourceName, 200),
    videoUrl: options.videoUrl ?? null,
    servings: servings.servings,
    servingLabel: servings.servingLabel,
    prepMinutes,
    cookMinutes,
    totalMinutes,
    cuisine,
    mealType,
    difficulty,
    notes: null,
    rating: null,
    calories: nutritionValues[0],
    proteinG: nutritionValues[1],
    carbsG: nutritionValues[2],
    fatG: nutritionValues[3],
    nutritionSource: hasNutrition ? (requestedNutritionSource ?? "ai") : null,
    parentRecipeId: null,
    tags: normalizeTags(tags),
    ingredients,
    steps: steps.slice(0, 200).map((step) => ({
      instruction: normalizeUnitsInText(
        convertTemperaturesInText(step.instruction, "metric"),
      ),
      groupName: step.groupName,
      timerSeconds: null,
    })),
  };

  const parsed = RecipeInputSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new ImportError(
      "NO_RECIPE_FOUND",
      "The extracted recipe did not match the recipe format",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}
