import { Agent, fetch } from "undici";

import { looksLikeBotChallenge } from "./blocked";
import { ImportError } from "./errors";
import { assertPublicUrl, createSafeLookup } from "./ssrf";

const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const BROWSER_HEADERS: Record<string, string> = {
  "user-agent": BROWSER_USER_AGENT,
  accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "accept-language": "da-DK,da;q=0.9,en-US;q=0.8,en;q=0.7",
  "cache-control": "no-cache",
  pragma: "no-cache",
  "sec-ch-ua": '"Chromium";v="131", "Not_A Brand";v="24"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "upgrade-insecure-requests": "1",
};

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  accept?: string;
  headers?: Record<string, string>;
  contentTypes?: RegExp;
  allowMissingContentType?: boolean;
  detectBlocked?: boolean;
  method?: "GET" | "POST";
  body?: string;
}

export interface SafeFetchResult {
  buffer: Buffer;
  contentType: string;
  finalUrl: string;
  status: number;
}

async function readBody(
  response: Awaited<ReturnType<typeof fetch>>,
  maxBytes: number,
): Promise<Buffer> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    throw new ImportError("TOO_LARGE", "The page is too large to import");
  }

  if (!response.body) return Buffer.alloc(0);

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new ImportError("TOO_LARGE", "The page is too large to import");
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks);
}

async function readSnippet(
  response: Awaited<ReturnType<typeof fetch>>,
  maxBytes: number,
): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(Buffer.from(slice));
      total += slice.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  return Buffer.concat(chunks).toString("utf8");
}

export async function safeFetch(
  input: string | URL,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const signal = AbortSignal.timeout(timeoutMs);
  const agent = new Agent({
    connect: {
      lookup: createSafeLookup() as never,
      timeout: Math.min(timeoutMs, 10_000),
    },
    headersTimeout: timeoutMs,
    bodyTimeout: timeoutMs,
  });

  try {
    let current = await assertPublicUrl(input);
    const headers: Record<string, string> = {
      ...BROWSER_HEADERS,
      ...(options.accept ? { accept: options.accept } : {}),
      ...options.headers,
    };

    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
      let response: Awaited<ReturnType<typeof fetch>>;
      try {
        response = await fetch(current, {
          method: options.method ?? "GET",
          body: options.body,
          redirect: "manual",
          dispatcher: agent,
          signal,
          headers,
        });
      } catch {
        if (signal.aborted) {
          throw new ImportError("FETCH_FAILED", "The site took too long to respond");
        }
        throw new ImportError("FETCH_FAILED", "Could not reach that site");
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location) {
          throw new ImportError("FETCH_FAILED", "The site sent a broken redirect");
        }
        if (redirect === MAX_REDIRECTS) {
          throw new ImportError("FETCH_FAILED", "Too many redirects");
        }
        current = await assertPublicUrl(new URL(location, current));
        continue;
      }

      if (!response.ok) {
        let blocked = false;
        if (options.detectBlocked) {
          const snippet = await readSnippet(response, 64 * 1024);
          blocked = looksLikeBotChallenge(response.status, snippet);
        } else {
          await response.body?.cancel();
        }
        if (blocked) {
          throw new ImportError(
            "SITE_BLOCKED",
            "The site blocked the import request",
            { status: response.status },
          );
        }
        throw new ImportError(
          "FETCH_FAILED",
          response.status === 404
            ? "That page could not be found"
            : `The site returned HTTP ${response.status}`,
          { status: response.status },
        );
      }

      const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
      const typeOnly = contentType.split(";")[0].trim();
      if (!typeOnly && options.allowMissingContentType !== true) {
        await response.body?.cancel();
        throw new ImportError("UNSUPPORTED_CONTENT", "The site did not return a web page");
      }
      if (options.contentTypes && typeOnly && !options.contentTypes.test(typeOnly)) {
        await response.body?.cancel();
        throw new ImportError(
          "UNSUPPORTED_CONTENT",
          `Unsupported content type: ${typeOnly || "unknown"}`,
        );
      }

      const buffer = await readBody(response, maxBytes);
      if (options.detectBlocked) {
        const decoded = decodeBuffer(buffer, contentType);
        if (looksLikeBotChallenge(response.status, decoded)) {
          throw new ImportError(
            "SITE_BLOCKED",
            "The site blocked the import request",
            { status: response.status },
          );
        }
      }
      return {
        buffer,
        contentType,
        finalUrl: current.toString(),
        status: response.status,
      };
    }

    throw new ImportError("FETCH_FAILED", "Too many redirects");
  } finally {
    await agent.close().catch(() => undefined);
  }
}

function decodeBuffer(buffer: Buffer, contentType: string): string {
  const match = /charset=([^;]+)/i.exec(contentType);
  const charset = (match?.[1] ?? "utf-8").trim().replace(/["']/g, "").toLowerCase();
  try {
    return new TextDecoder(charset).decode(buffer);
  } catch {
    return buffer.toString("utf8");
  }
}

export interface FetchHtmlResult {
  html: string;
  finalUrl: string;
  contentType: string;
}

export async function fetchHtml(
  url: string,
  options: { headers?: Record<string, string> } = {},
): Promise<FetchHtmlResult> {
  const result = await safeFetch(url, {
    maxBytes: 6 * 1024 * 1024,
    contentTypes: /^(text\/html|application\/xhtml\+xml)$/i,
    accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    headers: options.headers,
    detectBlocked: true,
  });
  return {
    html: decodeBuffer(result.buffer, result.contentType),
    finalUrl: result.finalUrl,
    contentType: result.contentType,
  };
}

export interface FetchBinaryResult {
  buffer: Buffer;
  contentType: string;
  finalUrl: string;
}

export async function fetchBinary(
  url: string,
  options: SafeFetchOptions = {},
): Promise<FetchBinaryResult> {
  const result = await safeFetch(url, {
    maxBytes: options.maxBytes ?? 10 * 1024 * 1024,
    timeoutMs: options.timeoutMs ?? 20_000,
    accept: options.accept ?? "image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5",
    headers: options.headers,
    contentTypes: options.contentTypes ?? /^image\//i,
  });
  return {
    buffer: result.buffer,
    contentType: result.contentType,
    finalUrl: result.finalUrl,
  };
}
