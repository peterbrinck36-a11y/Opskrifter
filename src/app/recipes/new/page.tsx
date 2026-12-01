import type { Metadata } from "next";

import { RecipeForm } from "@/components/recipe-form";
import { emptyFormInitial } from "@/lib/recipe-form";

export const metadata: Metadata = {
  title: "New recipe",
};

export default function NewRecipePage() {
  return <RecipeForm mode="create" initial={emptyFormInitial()} />;
}
