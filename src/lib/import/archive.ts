import { ImportError } from "./errors";
import { fetchHtml, safeFetch } from "./fetch";

const AVAILABILITY_ENDPOINT = "https://archive.org/wayback/available";
const LOOKUP_TIMEOUT_MS = 15_000;

export interface ArchiveSnapshot {
  timestamp: string;
  /** The original page URL, without a fragment. */
  url: string;
}

export interface ArchivedHtml {
  html: string;
  /** Original page URL, so stored recipes keep pointing at the real site. */
  finalUrl: string;
  archiveUrl: string;
  timestamp: string;
}

function stripHash(input: string): string {
  const url = new URL(input);
  url.hash = "";
  return url.toString();
}

export function parseSnapshotPayload(payload: unknown, requestedUrl: string): ArchiveSnapshot | null {
  const closest = (
    payload as { archived_snapshots?: { closest?: Record<string, unknown> } }
  )?.archived_snapshots?.closest;
  if (!closest || closest.available !== true) return null;

  const timestamp = String(closest.timestamp ?? "");
  if (!/^\d{14}$/.test(timestamp)) return null;

  return { timestamp, url: stripHash(requestedUrl) };
}

export function buildSnapshotUrl(timestamp: string, url: string): string {
  return `https://web.archive.org/web/${timestamp}id_/${stripHash(url)}`;
}

export function archivedImageUrl(imageUrl: string, timestamp: string): string {
  return `https://web.archive.org/web/${timestamp}im_/${imageUrl}`;
}

export function formatSnapshotDate(timestamp: string): string {
  return `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`;
}

export async function lookupSnapshot(url: string): Promise<ArchiveSnapshot | null> {
  const lookup = new URL(AVAILABILITY_ENDPOINT);
  lookup.searchParams.set("url", stripHash(url));

  const response = await safeFetch(lookup, {
    maxBytes: 128 * 1024,
    timeoutMs: LOOKUP_TIMEOUT_MS,
    accept: "application/json",
    allowMissingContentType: true,
  });

  let payload: unknown;
  try {
    payload = JSON.parse(response.buffer.toString("utf8"));
  } catch {
    throw new ImportError("FETCH_FAILED", "The archive lookup returned an invalid response");
  }

  return parseSnapshotPayload(payload, url);
}

export async function fetchArchivedHtml(url: string): Promise<ArchivedHtml> {
  const snapshot = await lookupSnapshot(url);
  if (!snapshot) {
    throw new ImportError("FETCH_FAILED", "No archived copy of that page is available");
  }

  const page = await fetchHtml(buildSnapshotUrl(snapshot.timestamp, snapshot.url));
  return {
    html: page.html,
    finalUrl: snapshot.url,
    archiveUrl: page.finalUrl,
    timestamp: snapshot.timestamp,
  };
}

export async function findArchivedImageUrl(imageUrl: string): Promise<string | null> {
  const snapshot = await lookupSnapshot(imageUrl);
  return snapshot ? archivedImageUrl(imageUrl, snapshot.timestamp) : null;
}
