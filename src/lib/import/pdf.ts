import * as mupdf from "mupdf";
import sharp from "sharp";

import { extractRecipeFromPdfPages, extractRecipeFromText } from "@/lib/ai/recipe";
import type { RecipeDraft } from "@/lib/schemas/recipe";

import { enrichDraftWithAi } from "./enrich-ai";
import { ImportError } from "./errors";
import type { ImportMeta } from "./url";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_PAGES = 40;
const MAX_TEXT_CHARS = 120_000;
const MAX_RENDER_PAGES = 6;
const MIN_TEXT_CHARS = 250;
const RENDER_DPI = 150;

export interface PdfImportResult {
  draft: RecipeDraft;
  meta: ImportMeta;
}

function titleFromFilename(filename: string): string {
  const base = filename
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base.slice(0, 200) || "Imported PDF";
}

function cleanFilename(filename: string): string {
  const base = filename.replace(/[\\/]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, 200) || "recipe.pdf";
}

function pdfMeta(
  method: "pdf-text" | "pdf-ocr",
  sourceName: string,
  warning?: string,
): ImportMeta {
  return {
    method,
    sourceName,
    imagePath: null,
    imageThumbPath: null,
    warnings: warning ? [warning] : [],
  };
}

/**
 * Read a PDF recipe. Text-based PDFs go straight to the text extractor; scanned
 * pages are rendered to JPEG and read with the vision model.
 */
export async function importRecipeFromPdf(
  file: Buffer,
  filename: string,
): Promise<PdfImportResult> {
  if (file.length === 0) {
    throw new ImportError("INVALID_PDF", "The PDF is empty.");
  }
  if (file.length > MAX_UPLOAD_BYTES) {
    throw new ImportError("TOO_LARGE", "PDF must be 20 MB or smaller.");
  }
  if (file.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new ImportError("INVALID_PDF", "That file is not a valid PDF.");
  }

  const sourceName = cleanFilename(filename);
  const fallbackTitle = titleFromFilename(sourceName);

  let doc: mupdf.Document;
  try {
    doc = mupdf.Document.openDocument(file, "application/pdf");
  } catch {
    throw new ImportError(
      "INVALID_PDF",
      "The PDF could not be opened. It may be corrupted or password-protected.",
    );
  }

  try {
    let pageCount = 0;
    try {
      pageCount = doc.countPages();
    } catch {
      throw new ImportError(
        "INVALID_PDF",
        "The PDF could not be read. It may be corrupted or password-protected.",
      );
    }

    if (pageCount < 1) {
      throw new ImportError("INVALID_PDF", "The PDF has no pages.");
    }

    let text = "";
    const textPageCount = Math.min(pageCount, MAX_TEXT_PAGES);

    for (let index = 0; index < textPageCount; index += 1) {
      let page: mupdf.Page | null = null;
      try {
        page = doc.loadPage(index);
        text += `${page.toStructuredText("preserve-whitespace").asText()}\n\n`;
      } catch {
        // A single unreadable page should not block a text-based recipe.
      } finally {
        page?.destroy();
      }
      if (text.length >= MAX_TEXT_CHARS) break;
    }

    const cleanedText = text.slice(0, MAX_TEXT_CHARS).trim();
    const meaningfulChars = cleanedText.replace(/\s+/g, " ").trim().length;

    if (meaningfulChars >= MIN_TEXT_CHARS) {
      const draft = await extractRecipeFromText(
        { title: fallbackTitle, pageText: cleanedText },
        {
          sourceType: "pdf",
          sourceName,
          fallbackTitle,
          nutritionSource: "ai",
        },
      );
      const enriched = await enrichDraftWithAi(draft);
      return {
        draft: enriched.draft,
        meta: pdfMeta("pdf-text", sourceName, enriched.warning),
      };
    }

    const pagesToRender = Math.min(pageCount, MAX_RENDER_PAGES);
    const rendered: Buffer[] = [];

    for (let index = 0; index < pagesToRender; index += 1) {
      let page: mupdf.Page | null = null;
      let pixmap: mupdf.Pixmap | null = null;
      try {
        page = doc.loadPage(index);
        const scale = RENDER_DPI / 72;
        pixmap = page.toPixmap(
          mupdf.Matrix.scale(scale, scale),
          mupdf.ColorSpace.DeviceRGB,
          false,
          true,
        );
        const png = Buffer.from(pixmap.asPNG());
        const jpeg = await sharp(png)
          .resize({ width: 1600, withoutEnlargement: true })
          .jpeg({ quality: 82 })
          .toBuffer();
        rendered.push(jpeg);
      } catch {
        // Skip a page that cannot be rendered; other pages may still contain it.
      } finally {
        pixmap?.destroy();
        page?.destroy();
      }
    }

    if (rendered.length === 0) {
      throw new ImportError(
        "NO_RECIPE_FOUND",
        "No readable recipe pages were found in this PDF.",
      );
    }

    const draft = await extractRecipeFromPdfPages(rendered, {
      sourceType: "pdf",
      sourceName,
      fallbackTitle,
      nutritionSource: "ai",
    });
    const enriched = await enrichDraftWithAi(draft);
    const warning =
      pageCount > pagesToRender
        ? `Only the first ${pagesToRender} pages were scanned for the recipe.`
        : undefined;

    return {
      draft: enriched.draft,
      meta: pdfMeta("pdf-ocr", sourceName, enriched.warning ?? warning),
    };
  } finally {
    doc.destroy();
  }
}
