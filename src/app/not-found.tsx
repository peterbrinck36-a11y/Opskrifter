import Link from "next/link";

import { buttonStyles } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
        404 — Not found
      </p>
      <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">
        This page slipped off the counter.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
        The link may be mistyped, or the recipe was removed. Everything you have
        saved is still in the library.
      </p>
      <Link href="/" className={`${buttonStyles("primary")} mt-7`}>
        Back to the library
      </Link>
    </div>
  );
}
