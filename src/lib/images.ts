export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  // Already a local public path (e.g. /seed/foo.webp).
  if (trimmed.startsWith("/")) return trimmed;
  return `/api/images/${encodeURIComponent(trimmed)}`;
}
