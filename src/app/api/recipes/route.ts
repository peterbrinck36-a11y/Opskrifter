import { NextResponse } from "next/server";

import {
  createRecipe,
  listRecipes,
} from "@/db/recipes";
import { apiError, readJson, serverError, validationError } from "@/lib/api";
import {
  RecipeInputSchema,
  RecipeSearchSchema,
} from "@/lib/schemas/recipe";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const url = new URL(request.url);
    const parsed = RecipeSearchSchema.safeParse({
      q: url.searchParams.get("q") ?? "",
      tag: url.searchParams.get("tag") ?? "",
    });
    if (!parsed.success) return validationError(parsed.error);

    return NextResponse.json({ recipes: listRecipes(parsed.data) });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await readJson(request);
    if (body === null) {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = RecipeInputSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const id = createRecipe(parsed.data);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
