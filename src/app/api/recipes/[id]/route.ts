import { NextResponse } from "next/server";

import {
  deleteRecipe,
  getRecipe,
  updateRecipe,
} from "@/db/recipes";
import { apiError, readJson, serverError, validationError } from "@/lib/api";
import { RecipeInputSchema } from "@/lib/schemas/recipe";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await params;
    const recipe = getRecipe(id);
    if (!recipe) return apiError(404, "NOT_FOUND", "Recipe not found.");
    return NextResponse.json({ recipe });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await params;
    const body = await readJson(request);
    if (body === null) {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = RecipeInputSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);

    const updated = updateRecipe(id, parsed.data);
    if (!updated) return apiError(404, "NOT_FOUND", "Recipe not found.");
    return NextResponse.json({ id });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await params;
    const deleted = deleteRecipe(id);
    if (!deleted) return apiError(404, "NOT_FOUND", "Recipe not found.");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError(error);
  }
}
