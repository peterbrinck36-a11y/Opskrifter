import { unlink } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getImagesDir } from "@/db/paths";
import {
  getRecipeImage,
  isRecipeImageReferenced,
  updateRecipeImage,
} from "@/db/recipes";
import { apiError, serverError } from "@/lib/api";
import { ImportError } from "@/lib/import/errors";
import { archiveImageBuffer } from "@/lib/import/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_BODY_BYTES = 12 * 1024 * 1024;

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function removeIfUnused(filename: string | null | undefined): Promise<void> {
  if (!filename) return;
  if (path.basename(filename) !== filename) return;
  if (isRecipeImageReferenced(filename)) return;
  try {
    await unlink(path.join(getImagesDir(), filename));
  } catch {
    // The file may already be gone; leave the database as the source of truth.
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await params;
    const current = getRecipeImage(id);
    if (!current) return apiError(404, "NOT_FOUND", "Recipe not found.");

    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return apiError(413, "TOO_LARGE", "The image is larger than 10 MB.");
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return apiError(400, "INVALID_IMAGE", "Upload an image file.");
    }

    const file = form.get("image");
    if (!file || typeof file === "string" || !("arrayBuffer" in file)) {
      return apiError(400, "INVALID_IMAGE", "Upload an image file.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return apiError(413, "TOO_LARGE", "The image is larger than 10 MB.");
    }

    let archived;
    try {
      archived = await archiveImageBuffer(
        Buffer.from(await file.arrayBuffer()),
        { prefix: "recipe" },
      );
    } catch (error) {
      if (error instanceof ImportError) {
        return apiError(error.status, error.code, error.message);
      }
      return serverError(error);
    }

    if (!updateRecipeImage(id, archived)) {
      await removeIfUnused(archived.imagePath);
      await removeIfUnused(archived.imageThumbPath);
      return apiError(404, "NOT_FOUND", "Recipe not found.");
    }

    await removeIfUnused(current.imagePath);
    await removeIfUnused(current.imageThumbPath);

    return NextResponse.json(archived);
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
    const current = getRecipeImage(id);
    if (!current) return apiError(404, "NOT_FOUND", "Recipe not found.");

    if (!updateRecipeImage(id, { imagePath: null, imageThumbPath: null })) {
      return apiError(404, "NOT_FOUND", "Recipe not found.");
    }

    await removeIfUnused(current.imagePath);
    await removeIfUnused(current.imageThumbPath);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError(error);
  }
}
