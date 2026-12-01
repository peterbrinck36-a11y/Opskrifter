import { NextResponse } from "next/server";

import { listRecipeIngredientCatalog } from "@/db/recipes";
import { rankRecipesForFridge } from "@/lib/ai/fridge";
import { apiError, readJson } from "@/lib/api";
import { filterFridgeResult, attachFridgeCatalog } from "@/lib/fridge";
import { importErrorResponse } from "@/lib/import/http";
import { FridgeRequestSchema } from "@/lib/schemas/recipe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request): Promise<NextResponse> {
  const body = await readJson(request);
  if (body === null) {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = FridgeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Tell us what you have.", {
      formErrors: parsed.error.issues.map((issue) => issue.message),
    });
  }

  const catalog = listRecipeIngredientCatalog();
  if (catalog.length === 0) {
    return NextResponse.json({
      summary: "Your recipe box is empty. Import or add a recipe first.",
      results: [],
    });
  }

  try {
    const raw = await rankRecipesForFridge(parsed.data.ingredients, catalog);
    return NextResponse.json(attachFridgeCatalog(filterFridgeResult(raw, catalog), catalog));
  } catch (error) {
    return importErrorResponse(error);
  }
}
