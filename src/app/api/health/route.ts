import { NextResponse } from "next/server";

import { getDbState } from "@/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  try {
    const { client } = getDbState();
    client.prepare("select 1 as ok").get();

    return NextResponse.json(
      {
        status: "ok",
        database: "ok",
        aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY?.trim()),
        version: "0.1.0",
        latencyMs: Date.now() - started,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[health] database check failed:", error);
    return NextResponse.json(
      {
        status: "error",
        database: "error",
        aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY?.trim()),
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
