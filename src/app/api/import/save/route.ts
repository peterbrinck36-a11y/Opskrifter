import { existsSync } from "node:fs";
import path from "node:path";

import { NextResponse } from "next/server";
import { z } from "zod";

import { createRecipe } from "@/db/recipes";
import { getImagesDir } from "@/db/paths";
import { ImportError } from "@/lib/import/errors";
import { importErrorResponse } from "@/lib/import/http";
import { RecipeInputSchema } from "@/lib/schemas/recipe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ImageNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|jpe?g|png|gif|avif)$/i, "Invalid image name");

const BodySchema = z.object({
  recipe: z.unknown(),
  imagePath: ImageNameSchema.nullable().optional(),
  imageThumbPath: ImageNameSchema.nullable().optional(),
});

function imageExists(filename: string | null | undefined): boolean {
  if (!filename) return true;
  if (path.basename(filename) !== filename) return false;
  return existsSync(path.join(getImagesDir(), filename));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return importErrorResponse(new ImportError("SAVE_FAILED", "Send the recipe as JSON"));
  }

  const parsedBody = BodySchema.safeParse(body);
  if (!parsedBody.success) {
    return importErrorResponse(
      new ImportError("SAVE_FAILED", "The import could not be saved", parsedBody.error.flatten()),
    );
  }

  const recipe = RecipeInputSchema.safeParse(parsedBody.data.recipe);
  if (!recipe.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "The recipe is not valid",
          details: recipe.error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  const { imagePath, imageThumbPath } = parsedBody.data;
  if (!imageExists(imagePath) || !imageExists(imageThumbPath)) {
    return importErrorResponse(
      new ImportError("SAVE_FAILED", "The archived image is no longer available"),
    );
  }

  try {
    const id = createRecipe(recipe.data, {
      imagePath: imagePath ?? null,
      imageThumbPath: imageThumbPath ?? null,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("[import] save failed", error);
    return importErrorResponse(
      new ImportError("SAVE_FAILED", "The recipe could not be saved to the database"),
    );
  }
}
