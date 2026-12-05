/**
 * Deterministic timer detection for instruction steps.
 * No AI, no DOM dependencies.
 */

export interface DetectedTimer {
  start: number;
  end: number;
  /** Text shown on the timer pill, e.g. "25–30 minutes". */
  text: string;
  /** Lower bound of the duration, in seconds. */
  seconds: number;
  /** Upper bound for ranges, otherwise null. */
  maxSeconds: number | null;
}

const DURATION_PATTERN =
  /\b(?:for\s+|about\s+|approx(?:imately)?\s+|at least\s+|around\s+)?(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to|til)\s*(\d+(?:\.\d+)?))?\s*(seconds?|secs?|sekunder|sekund|minutes?|minutter|minut|mins?|hours?|hrs?|timer|time)(?:\s+(?:and\s+|og\s+)?(\d+(?:\.\d+)?)\s*(minutes?|minutter|minut|mins?|seconds?|secs?|sekunder|sekund))?\b/gi;

function toSeconds(value: number, unit: string): number {
  const normalized = unit.toLowerCase();
  if (/^(?:hours?|hrs?|timer|time)$/.test(normalized)) return value * 3600;
  if (/^(?:minutes?|mins?|minutter|minut)$/.test(normalized)) return value * 60;
  return value;
}

/** Find every duration phrase in a block of instruction text. */
export function findTimers(text: string): DetectedTimer[] {
  const timers: DetectedTimer[] = [];
  if (!text) return timers;

  DURATION_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = DURATION_PATTERN.exec(text)) !== null) {
    const [full, minRaw, maxRaw, unit, extraRaw, extraUnit] = match;
    const lower = toSeconds(Number(minRaw), unit);
    const upper = maxRaw ? toSeconds(Number(maxRaw), unit) : null;
    const extra = extraRaw && extraUnit ? toSeconds(Number(extraRaw), extraUnit) : 0;
    const seconds = lower + extra;
    const maxSeconds = upper !== null ? upper + extra : null;

    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 86_400) continue;

    const firstDigit = full.search(/\d/);
    const offset = match.index + (firstDigit >= 0 ? firstDigit : 0);
    timers.push({
      start: offset,
      end: match.index + full.length,
      text: text.slice(offset, match.index + full.length).trim(),
      seconds,
      maxSeconds,
    });
  }

  return timers;
}

/** Format seconds as mm:ss (or h:mm:ss for long timers). */
export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

/** Format a duration in words, e.g. 5400 → "1 hr 30 min" (or "1 t 30 min"). */
export function formatDuration(
  seconds: number,
  locale: "en" | "da" = "en",
): string {
  const safe = Math.max(0, Math.round(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.round((safe % 3600) / 60);
  const hourUnit = locale === "da" ? "t" : "hr";
  if (hours > 0 && minutes > 0) return `${hours} ${hourUnit} ${minutes} min`;
  if (hours > 0) return `${hours} ${hourUnit}`;
  return `${Math.max(1, minutes)} min`;
}
