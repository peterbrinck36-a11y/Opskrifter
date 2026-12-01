import * as cheerio from "cheerio";

export type JsonObject = Record<string, unknown>;

export function asObject(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function typeIncludes(value: unknown, wanted: string): boolean {
  if (typeof value === "string") return value.toLowerCase() === wanted.toLowerCase();
  if (Array.isArray(value)) {
    return value.some((entry) => typeIncludes(entry, wanted));
  }
  return false;
}

function findRecipeNode(value: unknown, depth = 0): JsonObject | null {
  if (depth > 6 || value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findRecipeNode(entry, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const record = asObject(value);
  if (!record) return null;
  if (typeIncludes(record["@type"], "Recipe")) return record;

  for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement", "hasPart"]) {
    if (key in record) {
      const found = findRecipeNode(record[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export function findRecipeJsonLd(html: string): JsonObject | null {
  const $ = cheerio.load(html);
  const scripts = $('script[type="application/ld+json"]').toArray();
  for (const element of scripts) {
    const raw = $(element).text().trim();
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const found = findRecipeNode(parsed);
      if (found) return found;
    } catch {
      // Broken JSON-LD is common; try the next block.
    }
  }
  return null;
}

export function firstString(value: unknown): string | null {
  if (typeof value === "string") {
    const text = value.trim();
    return text || null;
  }
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = firstString(entry);
      if (found) return found;
    }
  }
  const record = asObject(value);
  if (record) {
    for (const key of ["name", "text", "url", "contentUrl", "value", "@value"]) {
      if (key in record) {
        const found = firstString(record[key]);
        if (found) return found;
      }
    }
  }
  return null;
}

export function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((entry) => stringArray(entry));
  if (typeof value === "string") {
    return value
      .split(/\r?\n|(?:\s*\|\s*)/)
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  if (typeof value === "number") return [String(value)];
  return [];
}

export function stripMarkup(value: string): string {
  if (!value) return "";
  if (!/[<&]/.test(value)) return value.trim();
  const $ = cheerio.load(value);
  return $.root().text().replace(/\s+/g, " ").trim();
}

export interface JsonLdIngredient {
  text: string;
}

export interface JsonLdStep {
  instruction: string;
  groupName: string | null;
}

function extractSteps(value: unknown, groupName: string | null = null): JsonLdStep[] {
  if (value === null || value === undefined) return [];
  if (typeof value === "string") {
    return value
      .split(/\r?\n+/)
      .map((line) => stripMarkup(line))
      .filter(Boolean)
      .map((instruction) => ({ instruction, groupName }));
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => extractSteps(entry, groupName));
  }
  const record = asObject(value);
  if (!record) return [];

  if (typeIncludes(record["@type"], "HowToSection")) {
    const sectionName = firstString(record.name) ?? groupName;
    const nested = record.itemListElement ?? record.steps ?? record.hasPart;
    return extractSteps(nested, sectionName);
  }

  if (typeIncludes(record["@type"], "HowToStep") || record.text || record.instruction) {
    const instruction = stripMarkup(
      firstString(record.text) ?? firstString(record.instruction) ?? firstString(record.name) ?? "",
    );
    return instruction ? [{ instruction, groupName }] : [];
  }

  if (record.itemListElement) return extractSteps(record.itemListElement, groupName);
  return [];
}

function extractImage(value: unknown, baseUrl: string): string | null {
  const candidate = typeof value === "string" ? value : firstString(value);
  if (!candidate) return null;
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return null;
  }
}

export interface JsonLdExtraction {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  author: string | null;
  siteName: string | null;
  servings: number | string | null;
  prepTime: string | null;
  cookTime: string | null;
  totalTime: string | null;
  ingredients: string[];
  steps: JsonLdStep[];
  cuisine: string | null;
  category: string | null;
  keywords: string | null;
  suitableForDiet: string[];
  calories: string | null;
  protein: string | null;
  carbs: string | null;
  fat: string | null;
  videoUrl: string | null;
  datePublished: string | null;
}

export function extractJsonLdRecipe(
  recipe: JsonObject,
  pageUrl: string,
): JsonLdExtraction {  const nutrition = asObject(recipe.nutrition);
  const video = asObject(recipe.video);
  const author = recipe.author;
  const authorName =
    typeof author === "string"
      ? stripMarkup(author)
      : firstString(author);

  return {
    title: firstString(recipe.name) ? stripMarkup(firstString(recipe.name) ?? "") : null,
    description: firstString(recipe.description)
      ? stripMarkup(firstString(recipe.description) ?? "")
      : null,
    imageUrl: extractImage(recipe.image, pageUrl),
    author: authorName,
    siteName: firstString(recipe.publisher) ?? null,
    servings: firstString(recipe.recipeYield),
    prepTime: firstString(recipe.prepTime),
    cookTime: firstString(recipe.cookTime),
    totalTime: firstString(recipe.totalTime),
    ingredients: stringArray(recipe.recipeIngredient)
      .map((entry) => stripMarkup(entry))
      .filter(Boolean),
    steps: extractSteps(recipe.recipeInstructions),
    cuisine: firstString(recipe.recipeCuisine),
    category: firstString(recipe.recipeCategory),
    keywords: firstString(recipe.keywords),
    suitableForDiet: stringArray(recipe.suitableForDiet).map((entry) =>
      entry.replace(/^https?:\/\/schema\.org\//i, "").replace(/Diet$/i, ""),
    ),
    calories: firstString(nutrition?.calories),
    protein: firstString(nutrition?.proteinContent),
    carbs: firstString(nutrition?.carbohydrateContent),
    fat: firstString(nutrition?.fatContent),
    videoUrl:
      firstString(video?.contentUrl) ??
      firstString(video?.embedUrl) ??
      null,
    datePublished: firstString(recipe.datePublished),
  };
}

export function jsonLdToDraftInput(extraction: JsonLdExtraction): Record<string, unknown> {
  const tags: Array<{ name: string; category: string } | string> = [];
  if (extraction.cuisine) tags.push({ name: extraction.cuisine, category: "cuisine" });
  if (extraction.category) tags.push({ name: extraction.category, category: "meal" });
  if (extraction.keywords) {
    for (const keyword of extraction.keywords.split(/\s*,\s*|\s*\|\s*/)) {
      if (keyword.trim()) tags.push(keyword.trim());
    }
  }
  for (const diet of extraction.suitableForDiet) {
    if (diet.trim()) tags.push({ name: diet.trim(), category: "diet" });
  }

  return {
    title: extraction.title,
    description: extraction.description,
    servings: extraction.servings,
    prepMinutes: extraction.prepTime,
    cookMinutes: extraction.cookTime,
    totalMinutes: extraction.totalTime,
    cuisine: extraction.cuisine,
    mealType: extraction.category,
    tags,
    ingredients: extraction.ingredients,
    steps: extraction.steps.map((step) => ({
      instruction: step.instruction,
      groupName: step.groupName,
    })),
    calories: extraction.calories,
    proteinG: extraction.protein,
    carbsG: extraction.carbs,
    fatG: extraction.fat,
    nutritionSource: "manual",
    videoUrl: extraction.videoUrl,
    author: extraction.author,
  };
}
