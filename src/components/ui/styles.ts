import { cn } from "@/lib/format";

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const sizes = {
  sm: "min-h-9 px-3 text-xs",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-6 text-base",
} as const;

const variants = {
  primary:
    "bg-forest text-paper shadow-[inset_0_1px_0_rgb(255_255_255_/_0.12)] hover:bg-forest-deep",
  secondary:
    "border border-line bg-paper-raised text-ink hover:border-forest/40 hover:bg-forest-soft/60",
  ghost: "text-ink-soft hover:bg-paper-deep hover:text-ink",
  danger: "bg-terracotta text-paper hover:bg-terracotta-deep",
} as const;

export function buttonStyles(
  variant: keyof typeof variants = "primary",
  size: keyof typeof sizes = "md",
): string {
  return cn(base, sizes[size], variants[variant], focusRing);
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-paper-raised px-3.5 text-base text-ink placeholder:text-ink-faint/70 shadow-[inset_0_1px_2px_rgb(31_42_36_/_0.04)] transition focus:border-forest/50 focus:outline-none focus:ring-2 focus:ring-forest/15 sm:text-sm";

export const selectClass = cn(inputClass, "appearance-none pr-9");

export const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft";

export const hintClass = "mt-1.5 text-xs leading-relaxed text-ink-faint";

export const panelClass =
  "rounded-2xl border border-line-soft bg-paper-raised shadow-card";

export const chipClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors";

export const chipActiveClass = "border-forest bg-forest text-paper";
export const chipIdleClass =
  "border-line bg-paper-raised text-ink-soft hover:border-forest/40 hover:text-ink";

export const eyebrowClass =
  "text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta";
