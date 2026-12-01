import { NextResponse } from "next/server";
import { z } from "zod";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { status },
  );
}

export function validationError(error: z.ZodError): NextResponse {
  return apiError(
    400,
    "VALIDATION_ERROR",
    "Please check the highlighted fields.",
    z.flattenError(error),
  );
}

export function serverError(error: unknown): NextResponse {
  console.error("[api] unexpected error:", error);
  return apiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}

export async function readJson(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
