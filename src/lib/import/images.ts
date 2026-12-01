import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { getImagesDir } from "@/db/paths";
import { ImportError } from "./errors";
import { fetchBinary } from "./fetch";

export interface ArchivedImage {
  imagePath: string;
  imageThumbPath: string;
}

function sniffImage(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  if (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a") {
    return "gif";
  }
  if (buffer.toString("ascii", 4, 12) === "ftypavif") return "avif";
  return null;
}

async function writeAtomic(filePath: string, data: Buffer): Promise<void> {
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, data, { mode: 0o644 });
  await rename(temporary, filePath);
}

/**
 * Re-encodes an untrusted image into two local WebP files. The original bytes
 * are never served, which drops EXIF metadata and neutralizes malformed files.
 */
export async function archiveImageBuffer(
  buffer: Buffer,
  options: { prefix?: string } = {},
): Promise<ArchivedImage> {
  if (buffer.length > 10 * 1024 * 1024) {
    throw new ImportError("INVALID_IMAGE", "The image is larger than 10 MB");
  }
  if (!sniffImage(buffer)) {
    throw new ImportError("INVALID_IMAGE", "Unsupported or invalid image file");
  }

  let pipeline;
  try {
    pipeline = sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 }).rotate();
    const metadata = await pipeline.metadata();
    if (!metadata.width || !metadata.height) {
      throw new Error("missing dimensions");
    }
    if (metadata.width < 40 || metadata.height < 40) {
      throw new Error("image too small");
    }
  } catch {
    throw new ImportError("INVALID_IMAGE", "The image could not be decoded");
  }

  const id = `${options.prefix ?? "import"}-${randomUUID()}`;
  const heroName = `${id}.webp`;
  const thumbName = `${id}-thumb.webp`;
  const directory = getImagesDir();
  await mkdir(directory, { recursive: true });

  try {
    const hero = await sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    const thumb = await sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toBuffer();

    await writeAtomic(path.join(directory, heroName), hero);
    await writeAtomic(path.join(directory, thumbName), thumb);
  } catch {
    throw new ImportError("INVALID_IMAGE", "The image could not be converted");
  }

  return { imagePath: heroName, imageThumbPath: thumbName };
}

export async function archiveImageFromUrl(url: string): Promise<ArchivedImage> {
  const result = await fetchBinary(url, { maxBytes: 10 * 1024 * 1024 });
  return archiveImageBuffer(result.buffer);
}
