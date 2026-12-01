import { NextResponse } from "next/server";
import { z } from "zod";

import { createVariant } from "@/db/recipes";
import { apiError, readJson, serverError, validationError } from "@/lib/api";
import { RecipeInputSchema } from "@/lib/schemas/recipe";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const BodySchema = z.object({
  recipe: z.unknown(),
  label: z.string().trim().min(1, "Give the variant a name").max(80),
  prompt: z.string().trim().max(1000).nullable().optional(),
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

  const parsedBody = BodySchema.safeParse(body);
  if (!parsedBody.success) return validationError(parsedBody.error);

  const recipe = RecipeInputSchema.safeParse(parsedBody.data.recipe);
  if (!recipe.success) return validationError(recipe.error);

  try {
    const variantId = createVariant(id, recipe.data, {
      label: parsedBody.data.label,
      aiPrompt: parsedBody.data.prompt ?? null,
    });
    if (!variantId) return apiError(404, "NOT_FOUND", "Recipe not found.");
    return NextResponse.json({ id: variantId }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
