import { NextResponse } from "next/server";

import { updateRecipeMeta } from "@/db/recipes";
import { apiError, readJson, serverError, validationError } from "@/lib/api";
import { RecipeMetaPatchSchema } from "@/lib/schemas/recipe";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { id } = await params;
  const body = await readJson(request);
  if (body === null) {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = RecipeMetaPatchSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const updated = updateRecipeMeta(id, parsed.data);
    if (!updated) return apiError(404, "NOT_FOUND", "Recipe not found.");
    return NextResponse.json({ id });
  } catch (error) {
    return serverError(error);
  }
}
