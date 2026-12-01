import { NextResponse } from "next/server";

import { toImportError } from "./errors";

export function importErrorResponse(error: unknown): NextResponse {
  const mapped = toImportError(error);
  if (mapped.status >= 500) {
    console.error(`[import] ${mapped.code}: ${mapped.message}`);
  }
  return NextResponse.json(
    {
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(mapped.details ? { details: mapped.details } : {}),
      },
    },
    { status: mapped.status },
  );
}
