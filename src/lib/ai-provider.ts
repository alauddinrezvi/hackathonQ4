import OpenAI from "openai";

export type AiProviderName = "groq" | "openai";

export interface AiProvider {
  name: AiProviderName;
  client: OpenAI;
  /** Chat models tried in order (primary, then fallbacks). */
  chatModels: string[];
  /** Transcription models tried in order (primary, then fallback). */
  transcribeModels: string[];
}

function groqProvider(): AiProvider | null {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return null;
  const customChat = process.env.GROQ_MODEL?.trim();
  const chatModels = [
    ...(customChat ? [customChat] : []),
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
  ];
  return {
    name: "groq",
    client: new OpenAI({ apiKey: key, baseURL: "https://api.groq.com/openai/v1" }),
    chatModels: [...new Set(chatModels)],
    transcribeModels: [
      process.env.GROQ_TRANSCRIBE_MODEL?.trim() || "whisper-large-v3-turbo",
      "whisper-large-v3",
    ],
  };
}

function openAiProvider(): AiProvider | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  return {
    name: "openai",
    client: new OpenAI({ apiKey: key, baseURL: "https://api.openai.com/v1" }),
    chatModels: [process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini"],
    transcribeModels: ["gpt-4o-mini-transcribe", "whisper-1"],
  };
}

/**
 * Provider order: Groq (free tier, recommended) when GROQ_API_KEY is set,
 * then OpenAI when OPENAI_API_KEY is set. Routes try each in order.
 */
export function getAiProviders(): AiProvider[] {
  return [groqProvider(), openAiProvider()].filter((p): p is AiProvider => p !== null);
}

export const NO_PROVIDER_ERROR =
  "No AI provider configured. Set GROQ_API_KEY (recommended, free tier) or OPENAI_API_KEY on the server.";

export function describeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
