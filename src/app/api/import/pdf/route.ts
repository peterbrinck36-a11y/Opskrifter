import { NextResponse } from "next/server";

import { ImportError } from "@/lib/import/errors";
import { importErrorResponse } from "@/lib/import/http";
import { importRecipeFromPdf } from "@/lib/import/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BODY_BYTES = 22 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const declaredLength = Number(request.headers.get("content-length") ?? "");
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new ImportError("TOO_LARGE", "PDF must be 20 MB or smaller.");
    }

    const form = await request.formData().catch(() => null);
    if (!form) {
      throw new ImportError("INVALID_PDF", "Send the PDF as multipart form data.");
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ImportError("INVALID_PDF", "Attach a PDF file.");
    }
    if (file.size > MAX_BODY_BYTES) {
      throw new ImportError("TOO_LARGE", "PDF must be 20 MB or smaller.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await importRecipeFromPdf(buffer, file.name || "recipe.pdf");
    return NextResponse.json(result);
  } catch (error) {
    return importErrorResponse(error);
  }
}
