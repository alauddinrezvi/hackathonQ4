import { NextRequest, NextResponse } from "next/server";
import {
  describeError,
  getAiProviders,
  NO_PROVIDER_ERROR,
  type AiProvider,
} from "@/lib/ai-provider";

export const runtime = "nodejs";
export const maxDuration = 60;

async function transcribeWithProvider(
  provider: AiProvider,
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ transcript: string; model: string }> {
  let lastError: unknown = null;
  for (const model of provider.transcribeModels) {
    try {
      // Fresh in-memory File view for each attempt — still never written to disk
      const uploadable = new File([new Uint8Array(buffer)], fileName, { type: mimeType });
      const result = await provider.client.audio.transcriptions.create({
        file: uploadable,
        model,
        ...(provider.name === "groq" ? { response_format: "json" as const } : {}),
      });
      return { transcript: result.text?.trim() || "", model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`${provider.name} transcription failed.`);
}

export async function POST(req: NextRequest) {
  let audioBuffer: Buffer | null = null;
  let byteSize = 0;

  try {
    const providers = getAiProviders();
    if (providers.length === 0) {
      return NextResponse.json({ error: NO_PROVIDER_ERROR }, { status: 500 });
    }

    const formData = await req.formData();
    const file = formData.get("audio");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file in form field 'audio'." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "Uploaded audio file is empty." }, { status: 400 });
    }

    // Strict ephemeral in-memory processing — never written to disk or storage
    const arrayBuffer = await file.arrayBuffer();
    audioBuffer = Buffer.from(arrayBuffer);
    byteSize = audioBuffer.byteLength;

    const fileName = file.name || "meeting-audio.webm";
    const mimeType = file.type || "audio/webm";

    let transcriptText = "";
    let modelUsed = "";
    let providerUsed = "";
    const errors: string[] = [];

    for (const provider of providers) {
      try {
        const out = await transcribeWithProvider(provider, audioBuffer, fileName, mimeType);
        transcriptText = out.transcript;
        modelUsed = out.model;
        providerUsed = provider.name;
        break;
      } catch (err) {
        errors.push(`${provider.name}: ${describeError(err)}`);
      }
    }

    if (!providerUsed) {
      throw new Error(`Audio transcription failed (${errors.join(" | ")}).`);
    }

    // Immediately zero out and discard audio buffer in memory
    audioBuffer.fill(0);
    audioBuffer = null;
    const audioDeletedAt = new Date().toISOString();

    return NextResponse.json({
      transcript: transcriptText,
      audioDeletedAt,
      byteSize,
      modelUsed,
      providerUsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Audio transcription failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (audioBuffer) {
      audioBuffer.fill(0);
      audioBuffer = null;
    }
  }
}
