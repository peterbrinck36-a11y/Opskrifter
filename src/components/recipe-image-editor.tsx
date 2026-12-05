"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";

import { RecipeArtwork } from "@/components/recipe-card";
import { useI18n } from "@/components/i18n-provider";
import { imageUrl } from "@/lib/images";

interface ApiErrorBody {
  error?: { message?: string };
}

export function RecipeImageEditor({
  recipeId,
  title,
  imageSrc,
}: {
  recipeId: string;
  title: string;
  imageSrc: string | null;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  // undefined means "not changed here", so the server-rendered image wins.
  const [localImage, setLocalImage] = useState<string | null | undefined>(undefined);
  const image = localImage === undefined ? imageSrc : localImage;
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow choosing the same file again after a failed attempt.
    event.target.value = "";
    if (!file) return;

    setBusy("upload");
    setError(null);
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await fetch(`/api/recipes/${recipeId}/image`, {
        method: "POST",
        body: form,
      });
      const body = (await response.json().catch(() => null)) as
        | (ApiErrorBody & { imagePath?: string })
        | null;
      if (!response.ok) {
        setError(body?.error?.message ?? t("recipe.photoError"));
        return;
      }
      setLocalImage(imageUrl(body?.imagePath ?? null));
      router.refresh();
    } catch {
      setError(t("recipe.photoError"));
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (!window.confirm(t("recipe.removePhotoConfirm"))) return;

    setBusy("remove");
    setError(null);
    try {
      const response = await fetch(`/api/recipes/${recipeId}/image`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
        setError(body?.error?.message ?? t("recipe.photoError"));
        return;
      }
      setLocalImage(null);
      router.refresh();
    } catch {
      setError(t("recipe.photoError"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="relative h-full w-full" aria-busy={busy !== null}>
      <RecipeArtwork src={image} alt={title} loading="eager" />

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="sr-only"
        onChange={handleFile}
        aria-label={image ? t("recipe.changePhoto") : t("recipe.addPhoto")}
        tabIndex={-1}
      />

      <div className="absolute right-3 top-3 flex items-center gap-2">
        {busy ? (
          <span
            role="status"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper-raised/95 px-3 text-xs font-semibold text-ink shadow-sm backdrop-blur"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t("recipe.uploadingPhoto")}
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper-raised/95 px-3 text-xs font-semibold text-ink shadow-sm backdrop-blur transition-colors hover:bg-paper-raised"
            >
              <Camera className="size-4" aria-hidden="true" />
              {image ? t("recipe.changePhoto") : t("recipe.addPhoto")}
            </button>
            {image ? (
              <button
                type="button"
                onClick={handleRemove}
                className="grid size-11 place-items-center rounded-full bg-paper-raised/95 text-ink-faint shadow-sm backdrop-blur transition-colors hover:bg-terracotta-soft hover:text-terracotta-deep"
                aria-label={t("recipe.removePhoto")}
                title={t("recipe.removePhoto")}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </>
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className="absolute bottom-3 right-3 max-w-[75%] rounded-xl bg-terracotta px-3 py-2 text-xs font-medium text-paper shadow-sm"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
