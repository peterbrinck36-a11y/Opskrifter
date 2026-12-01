import sharp, { type Metadata } from "sharp";

import { extractRecipeFromPhoto } from "@/lib/ai/recipe";
import { ImportError } from "@/lib/import/errors";
import type { ImportMeta } from "@/lib/import/url";
import type { RecipeDraft } from "@/lib/schemas/recipe";
import { enrichDraftWithAi } from "./enrich-ai";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif"]);

export interface PhotoImportResult {
  draft: RecipeDraft;
  meta: ImportMeta;
}

export async function importRecipeFromPhoto(file: Buffer): Promise<PhotoImportResult> {
  if (file.length === 0) {
    throw new ImportError("INVALID_IMAGE", "The uploaded file is empty");
  }
  if (file.length > MAX_UPLOAD_BYTES) {
    throw new ImportError("INVALID_IMAGE", "The image is larger than 10 MB");
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(file, {
      failOn: "error",
      limitInputPixels: 40_000_000,
    }).metadata();
  } catch {
    throw new ImportError("INVALID_IMAGE", "The file is not a readable image");
  }

  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new ImportError(
      "INVALID_IMAGE",
      "Use a JPEG, PNG, WebP, GIF or AVIF image. SVG files are not accepted.",
    );
  }
  if (!metadata.width || !metadata.height || metadata.width < 80 || metadata.height < 80) {
    throw new ImportError("INVALID_IMAGE", "The image is too small to read");
  }

  let jpeg: Buffer;
  try {
    jpeg = await sharp(file, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2_000, height: 2_000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new ImportError("INVALID_IMAGE", "The image could not be prepared for OCR");
  }

  const draft = await extractRecipeFromPhoto(jpeg);
  const enriched = await enrichDraftWithAi(draft);
  return {
    draft: enriched.draft,
    meta: {
      method: "photo-ocr",
      sourceName: "Photo import",
      imagePath: null,
      imageThumbPath: null,
      warnings: enriched.warning ? [enriched.warning] : [],
    },
  };
}
