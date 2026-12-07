import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RecipeForm } from "@/components/recipe-form";
import { numberText, type RecipeFormInitial } from "@/lib/recipe-form";
import { getRecipe } from "@/db/recipes";
import { getTranslator } from "@/lib/i18n-server";
import { MAX_RECIPE_TAGS, normalizeTagList } from "@/lib/tags";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recipe = getRecipe(id);
  const { t } = await getTranslator();
  return {
    title: recipe
      ? t("recipe.editMeta", { title: recipe.title })
      : t("recipe.notFound"),
  };
}

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = getRecipe(id);
  if (!recipe) notFound();

  const initial: RecipeFormInitial = {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description ?? "",
    sourceType: recipe.sourceType,
    sourceUrl: recipe.sourceUrl ?? "",
    sourceName: recipe.sourceName ?? "",
    videoUrl: recipe.videoUrl ?? "",
    servings: numberText(recipe.servings),
    servingLabel: recipe.servingLabel,
    prepMinutes: numberText(recipe.prepMinutes),
    cookMinutes: numberText(recipe.cookMinutes),
    totalMinutes: numberText(recipe.totalMinutes),
    cuisine: recipe.cuisine ?? "",
    mealType: recipe.mealType ?? "",
    difficulty: recipe.difficulty ?? "",
    notes: recipe.notes ?? "",
    rating: numberText(recipe.rating),
    calories: numberText(recipe.calories),
    proteinG: numberText(recipe.proteinG),
    carbsG: numberText(recipe.carbsG),
    fatG: numberText(recipe.fatG),
    nutritionSource: recipe.nutritionSource ?? "",
    parentRecipeId: recipe.parentRecipeId,
    tags: normalizeTagList(recipe.tags, { max: MAX_RECIPE_TAGS }).map((tag) => ({
      key: tag.name,
      name: tag.name,
      category: tag.category,
    })),
    ingredients: recipe.ingredients.map((ingredient) => ({
      key: ingredient.id,
      amount: numberText(ingredient.amountNumeric),
      amountMax: numberText(ingredient.amountMax),
      unit: ingredient.unit ?? "",
      item: ingredient.item,
      prepNote: ingredient.prepNote ?? "",
      groupName: ingredient.groupName ?? "",
      optional: ingredient.optional,
      amountEstimated: ingredient.amountEstimated,
    })),
    steps: recipe.steps.map((step) => ({
      key: step.id,
      instruction: step.instruction,
      groupName: step.groupName ?? "",
    })),
  };

  return <RecipeForm mode="edit" initial={initial} />;
}
