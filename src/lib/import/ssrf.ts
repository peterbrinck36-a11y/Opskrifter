import dns from "node:dns";
import { isIP } from "node:net";

import { ImportError } from "./errors";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "kubernetes.default.svc",
]);

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
];

function isPrivateIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value))) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51) return true;
  if (a === 203 && b === 0) return true;
  if (a >= 224) return true;
  return false;
}

export function isPublicIpAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !isPrivateIpv4(address);
  if (family !== 6) return false;

  const normalized = address.toLowerCase().replace(/^\[|\]$/g, "");

  if (normalized === "::" || normalized === "::1") return false;

  // IPv4-mapped IPv6: ::ffff:127.0.0.1 or ::ffff:7f00:1
  const mapped = normalized.match(/^::ffff:(.+)$/);
  if (mapped) {
    const tail = mapped[1];
    if (tail.includes(".")) return !isPrivateIpv4(tail);
    const groups = tail.split(":");
    if (groups.length === 2) {
      const high = parseInt(groups[0], 16);
      const low = parseInt(groups[1], 16);
      if (Number.isFinite(high) && Number.isFinite(low)) {
        const ipv4 = `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
        return !isPrivateIpv4(ipv4);
      }
    }
    return false;
  }

  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return false;
  if (/^fe[89ab]/.test(normalized)) return false;
  if (normalized.startsWith("ff")) return false;
  if (normalized.startsWith("2001:db8")) return false;
  if (normalized.startsWith("64:ff9b")) return false;
  if (normalized.startsWith("2002")) return false;

  return true;
}

function normalizeHostname(hostname: string): string {
  return hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
}

/**
 * Resolves a hostname and rejects it unless every address is public. Callers
 * that open their own socket must connect to one of the returned addresses
 * (never look the name up again) so DNS rebinding cannot reach internal hosts.
 */
export async function resolvePublicAddresses(hostname: string): Promise<string[]> {
  const normalized = normalizeHostname(hostname);
  if (!normalized) {
    throw new ImportError("INVALID_URL", "The URL is missing a hostname");
  }
  if (BLOCKED_HOSTNAMES.has(normalized)) {
    throw new ImportError("BLOCKED_URL", "That host is not reachable from this server");
  }
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) {
    throw new ImportError("BLOCKED_URL", "That host is not reachable from this server");
  }

  if (isIP(normalized)) {
    if (!isPublicIpAddress(normalized)) {
      throw new ImportError("BLOCKED_URL", "Private and local addresses are not allowed");
    }
    return [normalized];
  }

  if (!normalized.includes(".")) {
    throw new ImportError("BLOCKED_URL", "Single-label hostnames are not allowed");
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.promises.lookup(normalized, { all: true, verbatim: true });
  } catch {
    throw new ImportError("FETCH_FAILED", `Could not resolve ${normalized}`);
  }

  if (addresses.length === 0) {
    throw new ImportError("FETCH_FAILED", `Could not resolve ${normalized}`);
  }
  if (addresses.some((entry) => !isPublicIpAddress(entry.address))) {
    throw new ImportError("BLOCKED_URL", "That host resolves to a private address");
  }

  return addresses.map((entry) => entry.address);
}

export async function assertPublicUrl(input: string | URL): Promise<URL> {
  let url: URL;
  try {
    url = input instanceof URL ? new URL(input.toString()) : new URL(input);
  } catch {
    throw new ImportError("INVALID_URL", "That does not look like a valid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ImportError("INVALID_URL", "Only http and https URLs are supported");
  }
  if (url.username || url.password) {
    throw new ImportError("BLOCKED_URL", "URLs with credentials are not allowed");
  }

  await resolvePublicAddresses(url.hostname);
  return url;
}

/**
 * DNS lookup used by the undici agent. The address validated here is the exact
 * address the socket connects to, which closes the DNS-rebinding gap that a
 * separate pre-flight check would leave open.
 */
export function createSafeLookup() {
  return (
    hostname: string,
    options: { all?: boolean; family?: number },
    callback: (
      error: NodeJS.ErrnoException | null,
      address: string | dns.LookupAddress[],
      family?: number,
    ) => void,
  ) => {
    dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
      if (error) {
        callback(error, "", 0);
        return;
      }
      if (!addresses.length || addresses.some((entry) => !isPublicIpAddress(entry.address))) {
        callback(
          Object.assign(new Error("Blocked private or local address"), { code: "EBLOCKED" }),
          "",
          0,
        );
        return;
      }
      const family = options.family === 4 || options.family === 6 ? options.family : undefined;
      const eligible = family
        ? addresses.filter((entry) => entry.family === family)
        : addresses;
      if (eligible.length === 0) {
        callback(
          Object.assign(new Error("No address for requested family"), { code: "ENOTFOUND" }),
          "",
          0,
        );
        return;
      }
      if (options.all) {
        callback(null, eligible);
      } else {
        callback(null, eligible[0].address, eligible[0].family);
      }
    });
  };
}
