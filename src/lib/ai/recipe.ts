import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

import {
  RecipeAmountEstimatesSchema,
  RecipeDraftSchema,
  RecipeEnrichmentSchema,
  RecipeModificationSchema,
  type RecipeDraft,
  type RecipeEnrichment,
  type RecipeInput,
  type RecipeModification,
} from "@/lib/schemas/recipe";
import {
  applyAmountEstimates,
  missingAmountIndexes,
  type AmountEstimateResult,
} from "@/lib/import/estimate-amounts";
import { normalizeDraft, type NormalizeDraftOptions } from "@/lib/import/normalize";
import {
  CANONICAL_TAGS,
  MAX_RECIPE_TAGS,
  TAG_CATEGORY_ORDER,
} from "@/lib/tags";

import { completeJson } from "./client";

interface AiRecipeOptions extends NormalizeDraftOptions {
  maxTokens?: number;
}

function userMessage(text: string): ChatCompletionMessageParam {
  return { role: "user", content: text };
}

function compact(value: string | null | undefined, max: number): string {
  if (!value) return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export interface TextRecipeSource {
  title?: string | null;
  description?: string | null;
  ingredients?: string[];
  steps?: string[];
  pageText?: string | null;
  siteName?: string | null;
  author?: string | null;
  cuisine?: string | null;
  category?: string | null;
  keywords?: string | null;
  diet?: string[];
  nutrition?: {
    calories?: string | null;
    protein?: string | null;
    carbs?: string | null;
    fat?: string | null;
  } | null;
}

function sourceText(source: TextRecipeSource): string {
  const lines: string[] = [];
  if (source.title) lines.push(`Title: ${source.title}`);
  if (source.siteName) lines.push(`Site: ${source.siteName}`);
  if (source.author) lines.push(`Author: ${source.author}`);
  if (source.description) lines.push(`Description: ${compact(source.description, 2_000)}`);
  if (source.cuisine) lines.push(`Cuisine hint: ${source.cuisine}`);
  if (source.category) lines.push(`Category hint: ${source.category}`);
  if (source.keywords) lines.push(`Keywords: ${source.keywords}`);
  if (source.diet?.length) lines.push(`Diet hints: ${source.diet.join(", ")}`);
  if (source.nutrition) {
    lines.push(
      `Nutrition hints: calories ${source.nutrition.calories ?? "?"}, protein ${
        source.nutrition.protein ?? "?"
      }, carbs ${source.nutrition.carbs ?? "?"}, fat ${source.nutrition.fat ?? "?"}`,
    );
  }
  if (source.ingredients?.length) {
    lines.push("", "Ingredients from the source:");
    lines.push(...source.ingredients.map((line) => `- ${line}`));
  }
  if (source.steps?.length) {
    lines.push("", "Instructions from the source:");
    lines.push(...source.steps.map((line, index) => `${index + 1}. ${line}`));
  }
  if (source.pageText) {
    lines.push("", "Cleaned page text:", compact(source.pageText, 55_000));
  }
  return lines.join("\n");
}

export async function extractRecipeFromText(
  source: TextRecipeSource,
  options: AiRecipeOptions = {},
): Promise<RecipeDraft> {
  const prompt = [
    "Extract the complete recipe from the material below.",
    "Use the source ingredients and instructions exactly where they are clear; repair obvious OCR/scraping line breaks.",
    "Do not add sponsored or unrelated content. Keep step order.",
    "If the source already has structured ingredients, preserve every one.",
    "If a quantity is a range, set amountNumeric to the lower value and amountMax to the upper value.",
    "Estimate nutrition per serving only when the source does not provide it, and set nutritionSource to \"ai\".",
    "",
    sourceText(source),
  ].join("\n");

  const raw = await completeJson({
    messages: [userMessage(prompt)],
    schema: RecipeDraftSchema,
    maxTokens: options.maxTokens ?? 10_000,
    temperature: 0.15,
    label: "recipe",
  });

  return normalizeDraft(raw, options);
}

export async function extractRecipeFromPhoto(
  jpeg: Buffer,
  options: AiRecipeOptions = {},
): Promise<RecipeDraft> {
  const base64 = jpeg.toString("base64");
  const prompt = [
    "The attached image is a photo or scan of a recipe: a cookbook page, handwritten card, or social-media screenshot.",
    "Read it carefully and extract the full recipe, including every ingredient quantity and every step.",
    "If handwriting is ambiguous, choose the most likely culinary reading rather than inventing a new ingredient.",
    "Do not include social-media captions, hashtags, or watermarks as steps.",
  ].join("\n");

  const messages: ChatCompletionMessageParam[] = [
    {
      role: "user",
      content: [
        { type: "text", text: prompt },
        {
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${base64}`, detail: "high" },
        },
      ],
    },
  ];

  const raw = await completeJson({
    messages,
    schema: RecipeDraftSchema,
    maxTokens: options.maxTokens ?? 8_000,
    temperature: 0.15,
    label: "recipe",
  });

  return normalizeDraft(raw, {
    sourceType: "photo",
    sourceName: "Photo import",
    nutritionSource: "ai",
    ...options,
  });
}

/**
 * Read one or more rendered PDF pages (scanned cookbook pages) with vision.
 */
export async function extractRecipeFromPdfPages(
  pages: Buffer[],
  options: AiRecipeOptions = {},
): Promise<RecipeDraft> {
  if (pages.length === 0) {
    throw new Error("No PDF pages to read");
  }

  const prompt = [
    `The attached images are pages from a PDF recipe${pages.length > 1 ? " (possibly scanned cookbook pages)" : ""}.`,
    "Read every page carefully and combine them into one complete recipe with every ingredient quantity and every step.",
    "Ignore page numbers, running headers, footers, chapter titles, and unrelated prose.",
    "If a word is ambiguous, choose the most likely culinary reading rather than inventing a new ingredient.",
    "Do not invent ingredients, quantities, or steps that are not supported by the pages.",
  ].join("\n");

  const messages: ChatCompletionMessageParam[] = [
    {
      role: "user",
      content: [
        { type: "text", text: prompt },
        ...pages.map((page) => ({
          type: "image_url" as const,
          image_url: {
            url: `data:image/jpeg;base64,${page.toString("base64")}`,
            detail: "high" as const,
          },
        })),
      ],
    },
  ];

  const raw = await completeJson({
    messages,
    schema: RecipeDraftSchema,
    maxTokens: options.maxTokens ?? 12_000,
    temperature: 0.15,
    label: "recipe",
  });

  return normalizeDraft(raw, {
    sourceType: "pdf",
    sourceName: "PDF import",
    nutritionSource: "ai",
    ...options,
  });
}

export interface YoutubeSource {
  title: string;
  channel: string | null;
  description: string | null;
  transcript: string | null;
  videoUrl: string;
}

export async function extractRecipeFromYoutube(
  source: YoutubeSource,
  options: AiRecipeOptions = {},
): Promise<RecipeDraft> {
  const transcript = source.transcript
    ? compact(source.transcript, 60_000)
    : "No transcript available. Use the description only.";

  const prompt = [
    "Extract the recipe from this YouTube cooking video's metadata and transcript.",
    "Use spoken quantities and steps when they are clear. Ignore intros, sponsors, subscribe requests and unrelated chat.",
    "If the description contains the written recipe, prefer its exact quantities.",
    "Cook the recipe in your head before answering: for every spoken number ask which ingredient it belongs to, even when the name is said in a different sentence than the number.",
    "Never invent a quantity. If the source states no amount for an ingredient, leave amountNumeric and amountMax null.",
    "If the video does not contain a complete recipe, return an empty ingredients list rather than inventing one.",
    "",
    `Video title: ${source.title}`,
    `Channel: ${source.channel ?? "unknown"}`,
    "",
    "Description:",
    compact(source.description, 12_000) || "(none)",
    "",
    "Transcript:",
    transcript,
  ].join("\n");

  const raw = await completeJson({
    messages: [userMessage(prompt)],
    schema: RecipeDraftSchema,
    maxTokens: options.maxTokens ?? 12_000,
    temperature: 0.15,
    label: "recipe",
  });

  return normalizeDraft(raw, {
    sourceType: "youtube",
    sourceUrl: source.videoUrl,
    sourceName: source.channel ?? "YouTube",
    videoUrl: source.videoUrl,
    fallbackTitle: source.title,
    nutritionSource: "ai",
    ...options,
  });
}

function ingredientLines(draft: RecipeDraft): string[] {
  return draft.ingredients.map((ingredient) => {
    const amount =
      ingredient.amountNumeric === null
        ? ""
        : `${ingredient.amountNumeric}${
            ingredient.amountMax !== null ? `–${ingredient.amountMax}` : ""
          }`;
    return [amount, ingredient.unit, ingredient.item, ingredient.prepNote]
      .filter(Boolean)
      .join(" ");
  });
}

/**
 * Suggests amounts for ingredients a spoken recipe never quantified. The AI
 * only proposes; `applyAmountEstimates` decides what is accepted and marks
 * every accepted amount as estimated.
 */
export async function estimateMissingAmounts(
  draft: RecipeDraft,
): Promise<AmountEstimateResult> {
  const targets = missingAmountIndexes(draft);
  if (targets.length === 0) return { draft, estimated: 0 };

  const requested = targets.map((index) => {
    const ingredient = draft.ingredients[index];
    const parts = [
      ingredient.item,
      ingredient.prepNote ? `(${ingredient.prepNote})` : "",
      ingredient.groupName ? `[${ingredient.groupName}]` : "",
      ingredient.optional ? "(optional)" : "",
    ].filter(Boolean);
    return `${index}. ${parts.join(" ")}`;
  });

  const prompt = [
    "This recipe was transcribed from a cooking video that never states some quantities.",
    `Suggest a realistic amount for each ingredient listed below, for a Danish home cook making ${draft.servings} ${draft.servingLabel}.`,
    "Use the ingredients that already have amounts, the serving count and the technique in the method to keep the batch consistent.",
    "Answer with Danish kitchen units only: g, dl, spsk, tsk, stk, fed, knivspids. Never use cups, ounces, pounds or Fahrenheit.",
    "Give whole household amounts that a person would actually measure, for example 100 g smør, 2 dl sukker, 3 stk æg, 1 tsk natron.",
    "Use unit null only for a whole count of pieces, such as bananas.",
    "Estimate every listed index, but return a lower and upper amount only when a range is genuinely common.",
    "Do not change or repeat ingredients that already have an amount.",
    "",
    draftContext(draft),
    "",
    "Ingredients without a stated amount (estimate these, keyed by their index):",
    ...requested,
  ].join("\n");

  const raw = await completeJson({
    messages: [userMessage(prompt)],
    schema: RecipeAmountEstimatesSchema,
    maxTokens: 2_000,
    temperature: 0.2,
    label: "amount estimate",
  });

  return applyAmountEstimates(draft, raw.amounts);
}

function draftContext(draft: RecipeDraft): string {
  return [
    `Title: ${draft.title}`,
    draft.description ? `Description: ${compact(draft.description, 1_500)}` : "",
    `Servings: ${draft.servings} ${draft.servingLabel}`,
    draft.cuisine ? `Cuisine: ${draft.cuisine}` : "",
    draft.mealType ? `Meal: ${draft.mealType}` : "",
    "",
    "Ingredients:",
    ...ingredientLines(draft).map((line, index) => `${index + 1}. ${line}`),
    "",
    "Instructions:",
    ...draft.steps.map((step, index) => `${index + 1}. ${step.instruction}`),
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function tagVocabulary(): string {
  return TAG_CATEGORY_ORDER.map((category) => {
    return `- ${category}: ${CANONICAL_TAGS[category].join(", ")}`;
  }).join("\n");
}

/** Generates structured tags, cuisine/meal metadata and per-serving macros. */
export async function enrichRecipeWithAi(
  draft: RecipeDraft,
): Promise<RecipeEnrichment> {
  const prompt = [
    "Classify this recipe and estimate its nutrition. Do not rewrite the recipe.",
    `Return at most ${MAX_RECIPE_TAGS} tags, and only tags from this fixed vocabulary:`,
    tagVocabulary(),
    "Never invent a tag. Do not use ingredients, difficulty, seasons, occasions or vague mood words as tags.",
    "Only claim a dietary flag when the ingredients support it. Return an empty tag list if no controlled tag fits.",
    "Write cuisine and mealType in English. Difficulty is easy, medium or hard.",
    "Estimate prep, cook and total minutes in whole minutes when the source does not state them; use null if impossible.",
    "Estimate per-serving nutrition only from the listed ingredients and servings. Use null if a value is genuinely unknowable.",
    "",
    draftContext(draft),
  ].join("\n");

  return completeJson({
    messages: [userMessage(prompt)],
    schema: RecipeEnrichmentSchema,
    maxTokens: 4_000,
    temperature: 0.2,
    label: "recipe enrichment",
  });
}

function recipeInputContext(input: RecipeInput): string {
  const ingredients = input.ingredients.map((ingredient) => ({
    amount: ingredient.amountNumeric,
    amountMax: ingredient.amountMax,
    unit: ingredient.unit,
    item: ingredient.item,
    prepNote: ingredient.prepNote,
    group: ingredient.groupName,
    optional: ingredient.optional,
  }));

  return JSON.stringify(
    {
      title: input.title,
      description: input.description,
      servings: input.servings,
      servingLabel: input.servingLabel,
      prepMinutes: input.prepMinutes,
      cookMinutes: input.cookMinutes,
      totalMinutes: input.totalMinutes,
      cuisine: input.cuisine,
      mealType: input.mealType,
      difficulty: input.difficulty,
      tags: input.tags.map((tag) => tag.name),
      ingredients,
      steps: input.steps.map((step) => step.instruction),
    },
    null,
    2,
  );
}

/**
 * Produces a full modified recipe for a user request. Saving is a separate
 * explicit action; this only returns the proposal.
 */
export async function modifyRecipeWithAi(
  input: RecipeInput,
  request: string,
): Promise<{ draft: RecipeDraft; changes: string[] }> {
  const prompt = [
    "Modify the recipe below according to the user's request.",
    "Apply only the requested change. Preserve all unrelated ingredients, quantities, step order and wording.",
    "When substituting an ingredient, update every place it is used, including step text.",
    "Keep the recipe in its original language. Keep Danish kitchen units and °C.",
    "Re-estimate per-serving nutrition when the change affects it.",
    "Return the complete modified recipe plus a short list of concrete changes.",
    "Do not include personal notes, ratings, or source metadata.",
    "",
    `User request: ${request}`,
    "",
    "Current recipe:",
    recipeInputContext(input),
  ].join("\n");

  const raw: RecipeModification = await completeJson({
    messages: [userMessage(prompt)],
    schema: RecipeModificationSchema,
    maxTokens: 16_000,
    temperature: 0.3,
    reasoningEffort: "high",
    label: "recipe modification",
  });

  const { changes, ...modified } = raw;
  const draft = normalizeDraft(modified, {
    sourceType: "ai_fork",
    sourceUrl: input.sourceUrl,
    sourceName: input.sourceName,
    videoUrl: input.videoUrl,
    fallbackTitle: input.title,
    nutritionSource: "ai",
  });

  return { draft, changes };
}
