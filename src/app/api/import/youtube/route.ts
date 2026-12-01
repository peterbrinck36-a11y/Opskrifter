import { NextResponse } from "next/server";
import { z } from "zod";

import { ImportError } from "@/lib/import/errors";
import { importErrorResponse } from "@/lib/import/http";
import { importRecipeFromYoutube } from "@/lib/import/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const BodySchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return importErrorResponse(new ImportError("INVALID_URL", "Send a JSON body with a url"));
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return importErrorResponse(
      new ImportError("INVALID_URL", "Paste a valid YouTube URL", parsed.error.flatten()),
    );
  }

  try {
    const result = await importRecipeFromYoutube(parsed.data.url);
    return NextResponse.json(result);
  } catch (error) {
    return importErrorResponse(error);
  }
}
