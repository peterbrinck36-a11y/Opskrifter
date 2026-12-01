import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

import { FridgeSearch } from "@/components/fridge-search";
import { eyebrowClass } from "@/components/ui/styles";

export const metadata: Metadata = {
  title: "Cook from my fridge",
  description:
    "Describe what you have and find saved recipes ranked by what you can already make.",
};

export default function FridgePage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All recipes
      </Link>

      <header className="mt-6 max-w-2xl">
        <p className={eyebrowClass}>Smart fridge search</p>
        <h1 className="mt-3 text-4xl leading-[1.05] text-ink sm:text-5xl">
          Cook from what you already have.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          Tell us what is in the fridge or pantry. DeepSeek compares it with every
          saved recipe, ranks the best matches, and shows what you still need.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-forest">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Only your saved recipes — nothing new is invented.
        </p>
      </header>

      <div className="mt-8">
        <FridgeSearch />
      </div>
    </div>
  );
}
