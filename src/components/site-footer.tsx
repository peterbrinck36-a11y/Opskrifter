import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line-soft">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-ink-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          <span className="font-display text-sm text-ink-soft">Opskrifter</span>{" "}
          — a quiet home for recipes you actually cook.
        </p>
        <p className="flex items-center gap-2">
          <span>Self-hosted recipe vault</span>
          <span aria-hidden="true">·</span>
          <Link href="/api/health" className="underline-offset-2 hover:underline">
            Status
          </Link>
        </p>
      </div>
    </footer>
  );
}
