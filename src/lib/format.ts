export function cn(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(" ");
}

/** "1 hr 15 min", "45 min", "2 hr" — or null for no duration. */
export function formatMinutes(minutes: number | null | undefined): string | null {
  if (minutes === null || minutes === undefined || minutes < 0) return null;
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours > 0 && rest > 0) return `${hours} hr ${rest} min`;
  if (hours > 0) return `${hours} hr`;
  return `${rest} min`;
}

export function formatDateTime(value: Date | number | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function sourceTypeLabel(sourceType: string): string {
  switch (sourceType) {
    case "url":
      return "Web import";
    case "photo":
      return "Photo import";
    case "youtube":
      return "YouTube";
    case "ai_fork":
      return "AI variant";
    default:
      return "My recipe";
  }
}

export function truncate(value: string, max = 160): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}
