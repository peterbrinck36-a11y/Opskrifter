import { looksLikeBotChallenge, looksLikeChallengeTitle } from "./blocked";
import { ImportError } from "./errors";
import { BROWSER_USER_AGENT } from "./fetch";
import { startGuardProxy } from "./guard-proxy";
import { assertPublicUrl } from "./ssrf";

const NAVIGATION_TIMEOUT_MS = 30_000;
const CHALLENGE_WAIT_MS = 30_000;
const MAX_HTML_BYTES = 6 * 1024 * 1024;
const BLOCKED_RESOURCE_TYPES = new Set(["image", "media", "font"]);

export interface BrowserPage {
  html: string;
  finalUrl: string;
  status: number;
}

export function isBrowserFallbackDisabled(): boolean {
  return process.env.IMPORT_BROWSER_DISABLED === "1";
}

async function loadChromium(): Promise<(typeof import("playwright"))["chromium"]> {
  try {
    const playwright = await import("playwright");
    return playwright.chromium;
  } catch {
    throw new ImportError(
      "FETCH_FAILED",
      "The headless browser is not available on this server",
    );
  }
}

export async function fetchHtmlWithBrowser(url: string): Promise<BrowserPage> {
  if (isBrowserFallbackDisabled()) {
    throw new ImportError("FETCH_FAILED", "The headless browser fallback is disabled");
  }

  const target = await assertPublicUrl(url);
  const chromium = await loadChromium();
  const proxy = await startGuardProxy();

  let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;
  try {
    browser = await chromium.launch({
      headless: true,
      chromiumSandbox: false,
      proxy: { server: proxy.server, bypass: "" },
      args: [
        "--disable-dev-shm-usage",
        "--disable-quic",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--disable-background-networking",
        "--proxy-bypass-list=<-loopback>",
      ],
    });

    const context = await browser.newContext({
      userAgent: BROWSER_USER_AGENT,
      serviceWorkers: "block",
      acceptDownloads: false,
      locale: "da-DK",
      timezoneId: "Europe/Copenhagen",
    });

    const checkedHosts = new Set<string>();
    const page = await context.newPage();

    await page.route("**/*", async (route) => {
      try {
        const requestUrl = route.request().url();
        const parsed = new URL(requestUrl);

        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          if (["data:", "blob:", "about:"].includes(parsed.protocol)) {
            await route.continue();
          } else {
            await route.abort("blockedbyclient");
          }
          return;
        }

        if (BLOCKED_RESOURCE_TYPES.has(route.request().resourceType())) {
          await route.abort("blockedbyclient");
          return;
        }

        const key = parsed.host.toLowerCase();
        if (!checkedHosts.has(key)) {
          await assertPublicUrl(parsed);
          checkedHosts.add(key);
        }
        await route.continue();
      } catch {
        await route.abort("blockedbyclient").catch(() => undefined);
      }
    });

    let status = 0;
    try {
      const response = await page.goto(target.toString(), {
        waitUntil: "domcontentloaded",
        timeout: NAVIGATION_TIMEOUT_MS,
      });
      status = response?.status() ?? 0;
    } catch {
      // The challenge may still be completing; the title check below decides.
    }

    const deadline = Date.now() + CHALLENGE_WAIT_MS;
    let title = await page.title().catch(() => "");
    while (looksLikeChallengeTitle(title) && Date.now() < deadline) {
      await page.waitForTimeout(1000);
      title = await page.title().catch(() => "");
    }

    if (looksLikeChallengeTitle(title)) {
      throw new ImportError(
        "SITE_BLOCKED",
        "The site's bot protection could not be solved",
      );
    }

    const html = await page.content();
    if (looksLikeBotChallenge(200, html)) {
      throw new ImportError("SITE_BLOCKED", "The site's bot protection could not be solved");
    }
    if (Buffer.byteLength(html, "utf8") > MAX_HTML_BYTES) {
      throw new ImportError("TOO_LARGE", "The page is too large to import");
    }
    if (html.trim().length < 200) {
      throw new ImportError("FETCH_FAILED", "The site returned an empty page");
    }

    const finalUrl = page.url();
    return {
      html,
      finalUrl: finalUrl.startsWith("http") ? finalUrl : target.toString(),
      status: status || 200,
    };
  } finally {
    await browser?.close().catch(() => undefined);
    await proxy.close().catch(() => undefined);
  }
}
