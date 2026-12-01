import {
  intlLocale,
  t,
  type Locale,
  type TranslationKey,
} from "@/lib/i18n";

export function cn(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(" ");
}

/** "1 hr 15 min", "45 min", "2 hr" — or null for no duration. */
export function formatMinutes(
  minutes: number | null | undefined,
  locale: Locale = "en",
): string | null {
  if (minutes === null || minutes === undefined || minutes < 0) return null;
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const hourUnit = locale === "da" ? "t" : "hr";
  if (hours > 0 && rest > 0) return `${hours} ${hourUnit} ${rest} min`;
  if (hours > 0) return `${hours} ${hourUnit}`;
  return `${rest} min`;
}

export function formatDateTime(
  value: Date | number | null | undefined,
  locale: Locale = "en",
): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

const SOURCE_TYPE_KEYS: Record<string, TranslationKey> = {
  url: "source.url",
  photo: "source.photo",
  pdf: "source.pdf",
  youtube: "source.youtube",
  ai_fork: "source.ai_fork",
  manual: "source.manual",
};

export function sourceTypeLabel(
  sourceType: string,
  locale: Locale = "en",
): string {
  return t(locale, SOURCE_TYPE_KEYS[sourceType] ?? "source.manual");
}

export function truncate(value: string, max = 160): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}
