"use client";

import { RotateCcw } from "lucide-react";

import { buttonStyles } from "@/components/ui/styles";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta">
        Something went wrong
      </p>
      <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">
        The kitchen hit a snag.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
        The page couldn’t load. Try again — if it keeps happening, check the
        container logs.
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-[11px] text-ink-faint">
          Ref: {error.digest}
        </p>
      ) : null}
      <button
        type="button"
        onClick={reset}
        className={`${buttonStyles("primary")} mt-7`}
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
