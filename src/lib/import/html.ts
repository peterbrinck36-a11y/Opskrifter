import { Readability } from "@mozilla/readability";
import * as cheerio from "cheerio";
import { JSDOM } from "jsdom";

const MAX_READABLE_CHARS = 60_000;

export interface PageMeta {
  title: string | null;
  siteName: string | null;
  description: string | null;
  imageUrl: string | null;
  canonicalUrl: string | null;
  author: string | null;
}

function metaContent($: cheerio.CheerioAPI, names: string[]): string | null {
  for (const name of names) {
    const value =
      $(`meta[property="${name}"]`).attr("content") ??
      $(`meta[name="${name}"]`).attr("content");
    if (value?.trim()) return value.trim();
  }
  return null;
}

function absoluteUrl(value: string | null, baseUrl: string): string | null {
  if (!value) return null;
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return null;
  }
}

export function extractPageMeta(html: string, pageUrl: string): PageMeta {
  const $ = cheerio.load(html);
  const title =
    metaContent($, ["og:title", "twitter:title"]) ??
    $("title").first().text().trim() ??
    null;
  const canonical = $('link[rel="canonical"]').attr("href") ?? null;
  return {
    title: title || null,
    siteName: metaContent($, ["og:site_name", "application-name"]) ?? null,
    description: metaContent($, ["og:description", "twitter:description", "description"]),
    imageUrl: absoluteUrl(
      metaContent($, ["og:image", "og:image:secure_url", "twitter:image"]),
      pageUrl,
    ),
    canonicalUrl: absoluteUrl(canonical, pageUrl),
    author: metaContent($, ["author", "article:author"]),
  };
}

export function readableText(html: string, pageUrl: string): string | null {
  let dom: JSDOM | null = null;
  try {
    dom = new JSDOM(html, { url: pageUrl });
    const article = new Readability(dom.window.document, {
      charThreshold: 100,
      keepClasses: false,
    }).parse();
    const text = article?.textContent?.trim();
    if (text && text.length > 100) {
      return text.replace(/\s+/g, " ").slice(0, MAX_READABLE_CHARS);
    }
  } catch {
    // Fall through to the much simpler Cheerio extraction.
  } finally {
    dom?.window.close();
  }

  try {
    const $ = cheerio.load(html);
    $("script, style, noscript, nav, footer, header, aside, form, svg, iframe").remove();
    const main =
      $("article").first().text() ||
      $("main").first().text() ||
      $('[role="main"]').first().text() ||
      $("body").text();
    const text = main.replace(/\s+/g, " ").trim();
    return text.length > 100 ? text.slice(0, MAX_READABLE_CHARS) : null;
  } catch {
    return null;
  }
}

export interface ReadablePage {
  text: string;
  meta: PageMeta;
  title: string | null;
  siteName: string | null;
  byline: string | null;
  excerpt: string | null;
}

export function extractReadablePage(html: string, pageUrl: string): ReadablePage {
  const meta = extractPageMeta(html, pageUrl);
  let title = meta.title;
  let siteName = meta.siteName;
  let byline = meta.author;
  let excerpt = meta.description;

  try {
    const dom = new JSDOM(html, { url: pageUrl });
    const article = new Readability(dom.window.document, {
      charThreshold: 100,
      keepClasses: false,
    }).parse();
    if (article) {
      title = article.title?.trim() || title;
      siteName = article.siteName?.trim() || siteName;
      byline = article.byline?.trim() || byline;
      excerpt = article.excerpt?.trim() || excerpt;
    }
    dom.window.close();
  } catch {
    // Metadata is still useful when Readability cannot parse the document.
  }

  const text = readableText(html, pageUrl);
  return {
    text: text ?? "",
    meta,
    title,
    siteName,
    byline,
    excerpt,
  };
}
