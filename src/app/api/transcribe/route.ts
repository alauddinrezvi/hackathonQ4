import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let audioBuffer: Buffer | null = null;
  let byteSize = 0;

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY is not configured on the server." },
        { status: 500 }
      );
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
      return NextResponse.json(
        { error: "Uploaded audio file is empty." },
        { status: 400 }
      );
    }

    // Strict ephemeral in-memory processing — never written to disk or storage
    const arrayBuffer = await file.arrayBuffer();
    audioBuffer = Buffer.from(arrayBuffer);
    byteSize = audioBuffer.byteLength;

    const openai = new OpenAI({ apiKey });
    const fileName = file.name || "meeting-audio.webm";
    const mimeType = file.type || "audio/webm";

    // Build an in-memory File for OpenAI SDK
    const uploadable = new File([new Uint8Array(audioBuffer)], fileName, { type: mimeType });

    let transcriptText = "";
    let modelUsed = "gpt-4o-mini-transcribe";

    try {
      const result = await openai.audio.transcriptions.create({
        file: uploadable,
        model: "gpt-4o-mini-transcribe",
      });
      transcriptText = result.text?.trim() || "";
    } catch {
      // Automatic fallback to whisper-1
      modelUsed = "whisper-1";
      const fallbackFile = new File([new Uint8Array(audioBuffer)], fileName, { type: mimeType });
      const fallback = await openai.audio.transcriptions.create({
        file: fallbackFile,
        model: "whisper-1",
      });
      transcriptText = fallback.text?.trim() || "";
    }

    // Immediately zero out and discard audio buffer in memory
    if (audioBuffer) {
      audioBuffer.fill(0);
      audioBuffer = null;
    }
    const audioDeletedAt = new Date().toISOString();

    return NextResponse.json({
      transcript: transcriptText,
      audioDeletedAt,
      byteSize,
      modelUsed,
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
