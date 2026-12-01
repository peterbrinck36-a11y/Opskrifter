import * as cheerio from "cheerio";

import { extractRecipeFromYoutube } from "@/lib/ai/recipe";
import { archiveImageFromUrl, type ArchivedImage } from "@/lib/import/images";
import type { ImportMeta, ImportMethod } from "@/lib/import/url";
import type { RecipeDraft } from "@/lib/schemas/recipe";

import { ImportError } from "./errors";
import { enrichDraftWithAi } from "./enrich-ai";
import { fetchHtml, safeFetch } from "./fetch";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (VIDEO_ID.test(trimmed)) return trimmed;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const hostname = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");

  if (hostname === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id && VIDEO_ID.test(id) ? id : null;
  }
  if (hostname !== "youtube.com" && hostname !== "music.youtube.com") return null;

  const v = url.searchParams.get("v");
  if (v && VIDEO_ID.test(v)) return v;

  const parts = url.pathname.split("/").filter(Boolean);
  if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) {
    const id = parts[1];
    return id && VIDEO_ID.test(id) ? id : null;
  }
  return null;
}

export function canonicalYoutubeUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

function balancedObject(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
}

export function extractYoutubeJson(html: string, marker: string): unknown | null {
  const markerIndex = html.indexOf(marker);
  if (markerIndex === -1) return null;
  const brace = html.indexOf("{", markerIndex + marker.length);
  if (brace === -1) return null;
  const json = balancedObject(html, brace);
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

interface YoutubeCaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

function pickCaptionTrack(player: unknown): YoutubeCaptionTrack | null {
  if (!player || typeof player !== "object") return null;
  const captions = (player as { captions?: unknown }).captions;
  if (!captions || typeof captions !== "object") return null;
  const renderer = (captions as { playerCaptionsTracklistRenderer?: unknown })
    .playerCaptionsTracklistRenderer;
  if (!renderer || typeof renderer !== "object") return null;
  const tracks = (renderer as { captionTracks?: unknown }).captionTracks;
  if (!Array.isArray(tracks) || tracks.length === 0) return null;

  const valid = tracks.filter(
    (track): track is YoutubeCaptionTrack =>
      Boolean(track) && typeof track === "object" && typeof track.baseUrl === "string",
  );
  if (valid.length === 0) return null;

  const preferred =
    valid.find((track) => track.languageCode === "da") ??
    valid.find((track) => track.languageCode === "en") ??
    valid.find((track) => track.languageCode?.startsWith("en")) ??
    valid[0];
  return preferred ?? null;
}

async function fetchCaptionText(baseUrl: string): Promise<string | null> {
  const url = new URL(baseUrl);
  url.searchParams.set("fmt", "json3");
  const result = await safeFetch(url, {
    maxBytes: 4 * 1024 * 1024,
    timeoutMs: 20_000,
    contentTypes: /^(application\/json|text\/xml|text\/plain|application\/xml)$/i,
    allowMissingContentType: true,
    accept: "application/json,text/xml,*/*;q=0.8",
  });
  const text = result.buffer.toString("utf8");

  try {
    const data = JSON.parse(text) as {
      events?: Array<{ segs?: Array<{ utf8?: string }> }>;
    };
    const lines = (data.events ?? [])
      .map((event) => (event.segs ?? []).map((segment) => segment.utf8 ?? "").join(""))
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line && line !== "\n");
    return lines.length > 0 ? lines.join("\n").slice(0, 60_000) : null;
  } catch {
    const $ = cheerio.load(text);
    const lines = $("text")
      .toArray()
      .map((element) => $(element).text().replace(/\s+/g, " ").trim())
      .filter(Boolean);
    return lines.length > 0 ? lines.join(" ").slice(0, 60_000) : null;
  }
}

interface YoutubeOembed {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

async function fetchOembed(id: string): Promise<YoutubeOembed | null> {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      canonicalYoutubeUrl(id),
    )}&format=json`;
    const result = await safeFetch(url, {
      maxBytes: 512 * 1024,
      timeoutMs: 15_000,
      contentTypes: /^application\/json$/i,
      allowMissingContentType: true,
      accept: "application/json",
    });
    return JSON.parse(result.buffer.toString("utf8")) as YoutubeOembed;
  } catch {
    return null;
  }
}

async function archiveYoutubeThumbnail(
  id: string,
  warnings: string[],
): Promise<ArchivedImage | null> {
  const candidates = [
    `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  ];
  for (const candidate of candidates) {
    try {
      return await archiveImageFromUrl(candidate);
    } catch {
      // Try the smaller thumbnail next.
    }
  }
  warnings.push("The video thumbnail could not be saved.");
  return null;
}

export interface YoutubeImportResult {
  draft: RecipeDraft;
  meta: ImportMeta;
  finalUrl: string;
}

export async function importRecipeFromYoutube(input: string): Promise<YoutubeImportResult> {
  const id = parseYoutubeId(input);
  if (!id) {
    throw new ImportError("INVALID_URL", "That is not a valid YouTube video URL");
  }
  const videoUrl = canonicalYoutubeUrl(id);
  const warnings: string[] = [];

  let title: string | null = null;
  let channel: string | null = null;
  let description: string | null = null;
  let transcript: string | null = null;
  let method: ImportMethod = "youtube-description";
  let pageHtml: string | null = null;

  try {
    const page = await fetchHtml(`${videoUrl}&hl=en&gl=US`, {
      headers: {
        cookie: "CONSENT=YES+cb; SOCS=CAI",
      },
    });
    pageHtml = page.html;
  } catch (error) {
    warnings.push(
      error instanceof Error
        ? `The YouTube page could not be loaded directly: ${error.message}`
        : "The YouTube page could not be loaded directly.",
    );
  }

  if (pageHtml) {
    const player = extractYoutubeJson(pageHtml, "ytInitialPlayerResponse");
    const details = player as
      | {
          videoDetails?: {
            title?: string;
            shortDescription?: string;
            author?: string;
          };
        }
      | null;

    title = details?.videoDetails?.title ?? null;
    channel = details?.videoDetails?.author ?? null;
    description = details?.videoDetails?.shortDescription ?? null;

    const track = pickCaptionTrack(player);
    if (track?.baseUrl) {
      try {
        transcript = await fetchCaptionText(track.baseUrl);
        if (transcript) method = "youtube-captions";
      } catch {
        warnings.push("The video captions could not be downloaded.");
      }
    }
    if (!transcript) {
      warnings.push("No captions were available; the description was used instead.");
    }
  }

  if (!title) {
    const oembed = await fetchOembed(id);
    title = oembed?.title ?? null;
    channel = channel ?? oembed?.author_name ?? null;
  }

  if (!title) {
    throw new ImportError(
      "YOUTUBE_UNAVAILABLE",
      "That video could not be read. It may be private, age-restricted or region-locked.",
    );
  }
  if (!transcript && !description?.trim()) {
    throw new ImportError(
      "YOUTUBE_UNAVAILABLE",
      "That video has no description or captions to extract a recipe from.",
    );
  }

  const draft = await extractRecipeFromYoutube(
    {
      title,
      channel,
      description,
      transcript,
      videoUrl,
    },
    {
      sourceType: "youtube",
      sourceUrl: videoUrl,
      sourceName: channel ?? "YouTube",
      videoUrl,
      fallbackTitle: title,
      nutritionSource: "ai",
    },
  );

  const enriched = await enrichDraftWithAi(draft);
  if (enriched.warning) warnings.push(enriched.warning);

  const image = await archiveYoutubeThumbnail(id, warnings);

  return {
    draft: enriched.draft,
    finalUrl: videoUrl,
    meta: {
      method,
      sourceName: channel ?? "YouTube",
      imagePath: image?.imagePath ?? null,
      imageThumbPath: image?.imageThumbPath ?? null,
      warnings,
    },
  };
}
