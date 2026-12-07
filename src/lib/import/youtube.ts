import { extractRecipeFromYoutube, estimateMissingAmounts } from "@/lib/ai/recipe";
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

// YouTube no longer serves `/api/timedtext` to non-browser clients: it answers
// 200 with an empty body unless the player attaches a proof-of-origin token.
// The transcript panel endpoint (`get_panel`) still works, so captions come from
// there. Its `params` field is protobuf, built from the video id alone.
// Fallbacks for when the watch page itself is blocked; the page normally
// supplies both values, so only `key` is pinned to YouTube's public web client.
const INNERTUBE_API_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INNERTUBE_CLIENT_VERSION = "2.20261206.00.00";
const TRANSCRIPT_PANEL_ID = "PAmodern_transcript_view";
const TRANSCRIPT_PARAMS_FIELD = 149;
const MAX_TRANSCRIPT_CHARS = 60_000;

function varint(value: number): number[] {
  const bytes: number[] = [];
  let remaining = value;
  while (remaining > 0x7f) {
    bytes.push((remaining & 0x7f) | 0x80);
    remaining >>>= 7;
  }
  bytes.push(remaining);
  return bytes;
}

function lengthDelimitedField(fieldNumber: number, payload: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from([...varint((fieldNumber << 3) | 2), ...varint(payload.length)]),
    payload,
  ]);
}

export function transcriptPanelParams(videoId: string): string {
  const inner = Buffer.concat([
    lengthDelimitedField(1, Buffer.from(videoId, "utf8")),
    Buffer.from([0x18, 0x04]),
  ]);
  return lengthDelimitedField(TRANSCRIPT_PARAMS_FIELD, inner).toString("base64");
}

export function collectTranscriptText(payload: unknown): string {
  const lines: string[] = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const segment = (node as { transcriptSegmentViewModel?: { simpleText?: unknown } })
      .transcriptSegmentViewModel;
    if (typeof segment?.simpleText === "string" && segment.simpleText.trim()) {
      lines.push(segment.simpleText.trim());
    }
    for (const value of Object.values(node as Record<string, unknown>)) visit(value);
  };
  visit(payload);
  return lines.join("\n");
}

interface InnertubeClient {
  key: string;
  version: string;
}

function innertubeClient(html: string): InnertubeClient {
  return {
    key: /"INNERTUBE_API_KEY":"([^"]+)"/.exec(html)?.[1] ?? INNERTUBE_API_KEY,
    version:
      /"INNERTUBE_CLIENT_VERSION":"([^"]+)"/.exec(html)?.[1] ?? INNERTUBE_CLIENT_VERSION,
  };
}

async function fetchTranscript(id: string, client: InnertubeClient): Promise<string | null> {
  const result = await safeFetch(
    `https://www.youtube.com/youtubei/v1/get_panel?key=${encodeURIComponent(client.key)}&prettyPrint=false`,
    {
      method: "POST",
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: client.version,
            hl: "en",
            gl: "US",
          },
        },
        panelId: TRANSCRIPT_PANEL_ID,
        params: transcriptPanelParams(id),
      }),
      headers: {
        "content-type": "application/json",
        origin: "https://www.youtube.com",
        cookie: "CONSENT=YES+cb; SOCS=CAI",
      },
      accept: "application/json",
      maxBytes: 8 * 1024 * 1024,
      timeoutMs: 20_000,
      contentTypes: /^application\/json$/i,
    },
  );

  const text = collectTranscriptText(JSON.parse(result.buffer.toString("utf8")));
  return text ? text.slice(0, MAX_TRANSCRIPT_CHARS) : null;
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
  let client: InnertubeClient = {
    key: INNERTUBE_API_KEY,
    version: INNERTUBE_CLIENT_VERSION,
  };

  try {
    const page = await fetchHtml(`${videoUrl}&hl=en&gl=US`, {
      headers: {
        cookie: "CONSENT=YES+cb; SOCS=CAI",
      },
    });
    pageHtml = page.html;
    client = innertubeClient(pageHtml);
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
  }

  let captionError = false;
  try {
    transcript = await fetchTranscript(id, client);
    if (transcript) method = "youtube-captions";
  } catch {
    captionError = true;
  }
  if (!transcript) {
    warnings.push(
      captionError
        ? "The video captions could not be downloaded; the description was used instead."
        : "No captions were available; the description was used instead.",
    );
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

  const extracted = await extractRecipeFromYoutube(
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

  // Spoken recipes rarely quantify everything; suggest the gaps so the recipe
  // is usable, and mark every suggestion as an estimate.
  let draft = extracted;
  try {
    const estimation = await estimateMissingAmounts(extracted);
    draft = estimation.draft;
    if (estimation.estimated > 0) {
      warnings.push(
        `The video did not state every amount; ${estimation.estimated} ${
          estimation.estimated === 1 ? "amount was" : "amounts were"
        } estimated by AI and marked "ca."`,
      );
    }
  } catch {
    warnings.push("The missing amounts could not be estimated.");
  }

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
