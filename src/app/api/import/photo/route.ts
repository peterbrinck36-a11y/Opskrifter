import { NextResponse } from "next/server";

import { ImportError } from "@/lib/import/errors";
import { importErrorResponse } from "@/lib/import/http";
import { importRecipeFromPhoto } from "@/lib/import/photo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY_BYTES = 12 * 1024 * 1024;

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return importErrorResponse(new ImportError("INVALID_IMAGE", "The image is larger than 10 MB"));
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return importErrorResponse(new ImportError("INVALID_IMAGE", "Upload an image file"));
  }

  const file = form.get("image");
  if (!file || typeof file === "string" || !("arrayBuffer" in file)) {
    return importErrorResponse(new ImportError("INVALID_IMAGE", "Upload an image file"));
  }
  if (file.size > MAX_BODY_BYTES) {
    return importErrorResponse(new ImportError("INVALID_IMAGE", "The image is larger than 10 MB"));
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await importRecipeFromPhoto(buffer);
    return NextResponse.json(result);
  } catch (error) {
    return importErrorResponse(error);
  }
}
