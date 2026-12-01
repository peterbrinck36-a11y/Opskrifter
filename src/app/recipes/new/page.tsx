import type { Metadata } from "next";

import { RecipeForm } from "@/components/recipe-form";
import { emptyFormInitial } from "@/lib/recipe-form";
import { getTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("form.eyebrowNew") };
}

export default function NewRecipePage() {
  return <RecipeForm mode="create" initial={emptyFormInitial()} />;
}
