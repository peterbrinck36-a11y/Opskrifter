import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { z } from "zod";

import { ImportError } from "@/lib/import/errors";

const BASE_URL = "https://api.deepseek.com";
const MODEL = "deepseek-flash";
const TIMEOUT_MS = 180_000;

let client: OpenAI | null = null;

export function isAiConfigured(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
}

export function getAiClient(): OpenAI {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new ImportError(
      "AI_NOT_CONFIGURED",
      "AI features need DEEPSEEK_API_KEY on the server",
    );
  }
  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL: BASE_URL,
      timeout: TIMEOUT_MS,
      maxRetries: 0,
    });
  }
  return client;
}

function extractJsonObject(raw: string): unknown {
  let text = raw.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The response did not contain a JSON object");
  }
  return JSON.parse(text.slice(start, end + 1));
}

function mapSdkError(error: unknown): ImportError {
  if (error instanceof ImportError) return error;
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new ImportError("AI_ERROR", "DeepSeek took too long to respond");
  }
  if (error instanceof OpenAI.APIError) {
    if (error.status === 401 || error.status === 403) {
      return new ImportError(
        "AI_ERROR",
        "DeepSeek rejected the API key. Check DEEPSEEK_API_KEY.",
      );
    }
    if (error.status === 429) {
      return new ImportError("AI_ERROR", "DeepSeek rate limit reached. Try again shortly.");
    }
    return new ImportError("AI_ERROR", `DeepSeek returned an error (${error.status ?? "unknown"})`);
  }
  if (error instanceof Error) {
    return new ImportError("AI_ERROR", error.message);
  }
  return new ImportError("AI_ERROR", "DeepSeek request failed");
}

export interface JsonCompletionOptions<T> {
  messages: ChatCompletionMessageParam[];
  schema: z.ZodType<T>;
  maxTokens?: number;
  temperature?: number;
  reasoningEffort?: "low" | "high" | "max";
  label?: string;
}

/**
 * Calls DeepSeek in JSON mode with the explicit JSON Schema in the system prompt.
 * The model can spend its budget on reasoning_content, so an empty content or a
 * "length" finish is treated as a retryable truncation, not invalid JSON.
 */
export async function completeJson<T>({
  messages,
  schema,
  maxTokens = 8_000,
  temperature = 0.2,
  reasoningEffort = "low",
  label = "recipe",
}: JsonCompletionOptions<T>): Promise<T> {
  const openai = getAiClient();
  const jsonSchema = z.toJSONSchema(schema, { io: "input" });
  const schemaText = JSON.stringify(jsonSchema, null, 2);

  const systemMessage: ChatCompletionMessageParam = {
    role: "system",
    content: [
      "You are a precise recipe extraction and normalization engine.",
      "Return exactly one JSON object and nothing else. No markdown, no commentary.",
      "Do not invent ingredients or steps. Use null when a value is genuinely unknown.",
      "Keep recipe content (title, description, ingredient names, instructions, notes) in the source's language; never translate it.",
      "Danish units do not mean Danish words: an English source must stay English (write \"olive oil\", not \"olivenolie\").",
      "Write tags, cuisine and mealType in English so the library stays consistent.",
      "All ingredient amounts must be numeric fields, never strings.",
      "Normalize all units to the Danish kitchen standard: g, kg, ml, dl, l, spsk, tsk, stk, fed, knivspids, dåse, skive, kvist, bundt, efter smag.",
      "Normalize temperatures to Celsius and keep the number in the instruction text.",
      "The object must validate against this JSON Schema:",
      schemaText,
    ].join("\n"),
  };

  const fullMessages: ChatCompletionMessageParam[] = [systemMessage, ...messages];
  let retryMessages: ChatCompletionMessageParam[] | null = null;
  let budget = Math.max(maxTokens, 8_000);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let rawContent = "";
    try {
      const body: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
        model: MODEL,
        messages: retryMessages ?? fullMessages,
        response_format: { type: "json_object" },
        temperature,
        max_tokens: budget,
      };
      (body as unknown as Record<string, unknown>).reasoning_effort = reasoningEffort;

      const completion = await openai.chat.completions.create(body, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const choice = completion.choices[0];
      rawContent = choice?.message?.content?.trim() ?? "";

      if (choice?.finish_reason === "length") {
        budget = Math.min(32_000, budget * 2);
        retryMessages = [
          ...(retryMessages ?? fullMessages),
          {
            role: "user",
            content:
              "Your previous answer was cut off by the token limit. Return the complete JSON object again, but keep descriptions and steps concise.",
          },
        ];
        continue;
      }

      if (!rawContent) {
        retryMessages = [
          ...(retryMessages ?? fullMessages),
          {
            role: "user",
            content:
              "Your previous response had no visible JSON content. Return only the complete JSON object.",
          },
        ];
        continue;
      }

      const parsed = extractJsonObject(rawContent);
      const validated = schema.safeParse(parsed);
      if (validated.success) return validated.data;

      retryMessages = [
        ...(retryMessages ?? fullMessages),
        { role: "assistant", content: rawContent },
        {
          role: "user",
          content: [
            `The JSON did not match the required ${label} schema.`,
            "Fix every validation issue and return the complete corrected JSON object only.",
            JSON.stringify(z.flattenError(validated.error)),
          ].join("\n"),
        },
      ];
      budget = Math.max(budget, 8_000);
    } catch (error) {
      if (attempt === 0 && error instanceof SyntaxError && rawContent) {
        retryMessages = [
          ...(retryMessages ?? fullMessages),
          { role: "assistant", content: rawContent },
          {
            role: "user",
            content:
              "That was not valid JSON. Return the complete corrected JSON object only, with double-quoted keys and strings.",
          },
        ];
        continue;
      }
      throw mapSdkError(error);
    }
  }

  throw new ImportError(
    "AI_ERROR",
    "DeepSeek did not return a valid recipe after one retry. Try again.",
  );
}
