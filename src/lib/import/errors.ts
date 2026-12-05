export type ImportErrorCode =
  | "INVALID_URL"
  | "BLOCKED_URL"
  | "FETCH_FAILED"
  | "SITE_BLOCKED"
  | "UNSUPPORTED_CONTENT"
  | "TOO_LARGE"
  | "NO_RECIPE_FOUND"
  | "AI_NOT_CONFIGURED"
  | "AI_ERROR"
  | "INVALID_IMAGE"
  | "INVALID_PDF"
  | "YOUTUBE_UNAVAILABLE"
  | "SAVE_FAILED";

const STATUS: Record<ImportErrorCode, number> = {
  INVALID_URL: 400,
  BLOCKED_URL: 400,
  FETCH_FAILED: 502,
  SITE_BLOCKED: 502,
  UNSUPPORTED_CONTENT: 415,
  TOO_LARGE: 413,
  NO_RECIPE_FOUND: 422,
  AI_NOT_CONFIGURED: 503,
  AI_ERROR: 502,
  INVALID_IMAGE: 400,
  INVALID_PDF: 400,
  YOUTUBE_UNAVAILABLE: 422,
  SAVE_FAILED: 500,
};

export class ImportError extends Error {
  readonly code: ImportErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ImportErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ImportError";
    this.code = code;
    this.status = STATUS[code];
    this.details = details;
  }
}

export function isImportError(error: unknown): error is ImportError {
  return error instanceof ImportError;
}

export function toImportError(error: unknown): ImportError {
  if (isImportError(error)) return error;
  if (error instanceof Error) {
    return new ImportError("FETCH_FAILED", error.message);
  }
  return new ImportError("FETCH_FAILED", "Import failed unexpectedly");
}
