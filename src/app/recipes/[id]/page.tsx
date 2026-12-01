import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RecipeView } from "@/components/recipe-view";
import { getRecipe } from "@/db/recipes";
import { getTranslator } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recipe = getRecipe(id);
  const { t } = await getTranslator();
  return { title: recipe?.title ?? t("recipe.notFound") };
}

export default async function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = getRecipe(id);
  if (!recipe) notFound();

  return <RecipeView recipe={recipe} />;
}
