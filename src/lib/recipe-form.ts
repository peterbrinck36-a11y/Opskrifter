import type {
  Difficulty,
  NutritionSource,
  RecipeDraft,
  SourceType,
  TagCategory,
} from "@/lib/schemas/recipe";
import { MAX_RECIPE_TAGS, normalizeTagList } from "@/lib/tags";

export interface IngredientDraft {
  key: string;
  amount: string;
  amountMax: string;
  unit: string;
  item: string;
  prepNote: string;
  groupName: string;
  optional: boolean;
  /** AI estimated this amount; cleared as soon as a human types one. */
  amountEstimated: boolean;
}

export interface StepDraft {
  key: string;
  instruction: string;
  groupName: string;
}

export interface TagDraft {
  key: string;
  name: string;
  category: TagCategory;
}

export interface RecipeFormInitial {
  id?: string;
  title: string;
  description: string;
  sourceType: SourceType;
  sourceUrl: string;
  sourceName: string;
  videoUrl: string;
  servings: string;
  servingLabel: string;
  prepMinutes: string;
  cookMinutes: string;
  totalMinutes: string;
  cuisine: string;
  mealType: string;
  difficulty: Difficulty | "";
  notes: string;
  rating: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  nutritionSource: NutritionSource | "";
  parentRecipeId: string | null;
  tags: TagDraft[];
  ingredients: IngredientDraft[];
  steps: StepDraft[];
}

export function newRowKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `row-${Math.random().toString(36).slice(2)}`;
}

export function emptyIngredient(): IngredientDraft {
  return {
    key: newRowKey(),
    amount: "",
    amountMax: "",
    unit: "",
    item: "",
    prepNote: "",
    groupName: "",
    optional: false,
    amountEstimated: false,
  };
}

export function emptyStep(): StepDraft {
  return { key: newRowKey(), instruction: "", groupName: "" };
}

export function emptyFormInitial(): RecipeFormInitial {
  return {
    title: "",
    description: "",
    sourceType: "manual",
    sourceUrl: "",
    sourceName: "",
    videoUrl: "",
    servings: "4",
    servingLabel: "servings",
    prepMinutes: "",
    cookMinutes: "",
    totalMinutes: "",
    cuisine: "",
    mealType: "",
    difficulty: "",
    notes: "",
    rating: "",
    calories: "",
    proteinG: "",
    carbsG: "",
    fatG: "",
    nutritionSource: "",
    parentRecipeId: null,
    tags: [],
    ingredients: [emptyIngredient()],
    steps: [emptyStep()],
  };
}

export function numberText(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(".", ",");
}

export function draftToFormInitial(draft: RecipeDraft): RecipeFormInitial {
  return {
    title: draft.title ?? "",
    description: draft.description ?? "",
    sourceType: draft.sourceType ?? "manual",
    sourceUrl: draft.sourceUrl ?? "",
    sourceName: draft.sourceName ?? "",
    videoUrl: draft.videoUrl ?? "",
    servings: numberText(draft.servings) || "4",
    servingLabel: draft.servingLabel ?? "servings",
    prepMinutes: numberText(draft.prepMinutes),
    cookMinutes: numberText(draft.cookMinutes),
    totalMinutes: numberText(draft.totalMinutes),
    cuisine: draft.cuisine ?? "",
    mealType: draft.mealType ?? "",
    difficulty: draft.difficulty ?? "",
    notes: draft.notes ?? "",
    rating: numberText(draft.rating),
    calories: numberText(draft.calories),
    proteinG: numberText(draft.proteinG),
    carbsG: numberText(draft.carbsG),
    fatG: numberText(draft.fatG),
    nutritionSource: draft.nutritionSource ?? "",
    parentRecipeId: draft.parentRecipeId ?? null,
    tags: normalizeTagList(draft.tags, { max: MAX_RECIPE_TAGS }).map((tag) => ({
      key: newRowKey(),
      name: tag.name,
      category: tag.category,
    })),
    ingredients: draft.ingredients.map((ingredient) => ({
      key: newRowKey(),
      amount: numberText(ingredient.amountNumeric),
      amountMax: numberText(ingredient.amountMax),
      unit: ingredient.unit ?? "",
      item: ingredient.item,
      prepNote: ingredient.prepNote ?? "",
      groupName: ingredient.groupName ?? "",
      optional: ingredient.optional,
      amountEstimated: ingredient.amountEstimated,
    })),
    steps: draft.steps.map((step) => ({
      key: newRowKey(),
      instruction: step.instruction,
      groupName: step.groupName ?? "",
    })),
  };
}
