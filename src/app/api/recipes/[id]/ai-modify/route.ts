import { NextResponse } from "next/server";
import { z } from "zod";

import { getRecipe, recipeToInput } from "@/db/recipes";
import { modifyRecipeWithAi } from "@/lib/ai/recipe";
import { apiError, readJson } from "@/lib/api";
import { importErrorResponse } from "@/lib/import/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface RouteContext {
  params: Promise<{ id: string }>;
}

const BodySchema = z.object({
  prompt: z.string().trim().min(3, "Describe the change you want").max(1000),
});

export async function POST(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { id } = await params;
  const body = await readJson(request);
  if (body === null) {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Describe the change you want.", {
      formErrors: parsed.error.issues.map((issue) => issue.message),
    });
  }

  const recipe = getRecipe(id);
  if (!recipe) return apiError(404, "NOT_FOUND", "Recipe not found.");

  try {
    const proposal = await modifyRecipeWithAi(
      recipeToInput(recipe),
      parsed.data.prompt,
    );
    return NextResponse.json(proposal);
  } catch (error) {
    return importErrorResponse(error);
  }
}
