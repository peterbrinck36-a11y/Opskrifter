import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

import { getImagesDir } from "@/db/paths";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ filename: string }>;
}

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const SAFE_FILENAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { filename } = await params;

  if (
    !SAFE_FILENAME.test(filename) ||
    filename.includes("..") ||
    filename.includes("/") ||
    filename.includes("\\")
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const extension = path.extname(filename).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) {
    return new NextResponse("Not found", { status: 404 });
  }

  const imagesDir = getImagesDir();
  const resolved = path.resolve(imagesDir, filename);
  if (path.dirname(resolved) !== path.resolve(imagesDir)) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const file = await fs.readFile(resolved);
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "content-type": contentType,
        "content-length": String(file.byteLength),
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
