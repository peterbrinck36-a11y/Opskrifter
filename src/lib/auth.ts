/**
 * Minimal shared-password session helpers.
 *
 * Uses Web Crypto only so the same code runs in the Next.js proxy and in
 * Node route handlers. The token is an expiry timestamp plus an HMAC. The
 * password itself is never stored in the cookie.
 */

export const SESSION_COOKIE = "opskrifter_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function sign(secret: string, payload: string): Promise<Uint8Array> {
  const key = await importKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return new Uint8Array(signature);
}

export async function createSessionToken(
  secret: string,
  ttlSeconds: number = SESSION_TTL_SECONDS,
): Promise<string> {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `v1:${expiresAt}`;
  const signature = await sign(secret, payload);
  return `${expiresAt}.${toBase64Url(signature)}`;
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<boolean> {
  if (!token || !secret) return false;
  const separator = token.indexOf(".");
  if (separator <= 0) return false;

  const expiresAtRaw = token.slice(0, separator);
  const signatureRaw = token.slice(separator + 1);
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isSafeInteger(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const signature = fromBase64Url(signatureRaw);
  if (!signature) return false;

  const key = await importKey(secret);
  return crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    encoder.encode(`v1:${expiresAtRaw}`),
  );
}

export function configuredSessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}
