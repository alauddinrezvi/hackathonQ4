import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import type { StructuredNoteOutput } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are Zoom Note Taker — a strict, honest AI meeting note extractor.
Your job is to turn a raw meeting transcript (from any subject or domain) into one clean, concise, judge-ready structured note.

STRICT ACCURACY RULES (ZERO HALLUCINATIONS):
1. Purpose & Short Summary: Write 2–3 crisp, factual sentences explaining why the meeting happened and the core outcome.
2. Main Points: Concise factual bullet points covering the key discussion topics.
3. Decisions: Record every concrete decision made. PRESERVE EXACT NUMBERS, CURRENCIES, PERCENTAGES, NAMES, METRICS, AND DATES VERBATIM AS SPOKEN (e.g., "$48,500", "12%", "95ms", "14 story points", "Jan 15", "06:00 SGT"). Never round or paraphrase numbers.
4. Open Questions: List unresolved questions or items needing external confirmation.
5. Action Items: Extract concrete follow-up tasks.
   - Set "owner" ONLY when a specific person or role is explicitly named as owning that task in the transcript. Otherwise set "owner" to null. NEVER guess or invent an owner.
   - Set "deadline" ONLY when a specific date, day, or time is explicitly stated for that task in the transcript. Otherwise set "deadline" to null. NEVER guess or invent a deadline.
6. Unclear Moments: Whenever the transcript contains muffled audio, crosstalk, unintelligible segments, conflicting numbers, or ambiguous references, list each one explicitly prefixed with "[Unclear — needs host check] " and explain exactly what needs host verification. Never invent missing details. If everything was completely clear, return an empty array.`;

const NOTE_JSON_SCHEMA = {
  name: "meeting_note_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: [
      "purpose_summary",
      "main_points",
      "decisions",
      "open_questions",
      "action_items",
      "unclear_moments",
    ],
    properties: {
      purpose_summary: { type: "string" },
      main_points: { type: "array", items: { type: "string" } },
      decisions: { type: "array", items: { type: "string" } },
      open_questions: { type: "array", items: { type: "string" } },
      action_items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["task", "owner", "deadline"],
          properties: {
            task: { type: "string" },
            owner: { type: ["string", "null"] },
            deadline: { type: ["string", "null"] },
          },
        },
      },
      unclear_moments: { type: "array", items: { type: "string" } },
    },
  },
} as const;

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY is not configured on the server." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim() : "Zoom Meeting";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "General";
    const incomingAudioDeletedAt =
      typeof body.audioDeletedAt === "string" && body.audioDeletedAt ? body.audioDeletedAt : null;

    if (!transcript || transcript.length < 15) {
      return NextResponse.json(
        { error: "Transcript is too short to draft a reliable note. Provide at least a few sentences." },
        { status: 400 }
      );
    }

    const openai = new OpenAI({ apiKey });
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const completion = await openai.chat.completions.create({
      model,
      temperature: 0.1,
      response_format: {
        type: "json_schema",
        json_schema: NOTE_JSON_SCHEMA,
      },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Meeting Title: ${title}
Subject: ${subject}

Transcript:
${transcript}`,
        },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      throw new Error("OpenAI returned an empty response.");
    }

    const parsed = JSON.parse(rawContent) as StructuredNoteOutput;

    // Normalize unclear moments to guarantee the exact [Unclear — needs host check] prefix
    const normalizedUnclear = (parsed.unclear_moments || []).map((u) => {
      const trimmed = u.trim();
      if (trimmed.startsWith("[Unclear — needs host check]")) return trimmed;
      return `[Unclear — needs host check] ${trimmed.replace(/^\[Unclear[^\]]*\]\s*/i, "")}`;
    });

    const normalizedActions = (parsed.action_items || []).map((item) => ({
      task: item.task.trim(),
      owner: item.owner && item.owner.trim() && !/^(unassigned|none|n\/a|unknown|tbd)$/i.test(item.owner.trim())
        ? item.owner.trim()
        : null,
      deadline:
        item.deadline &&
        item.deadline.trim() &&
        !/^(none|no deadline|no deadline stated|n\/a|unknown|tbd)$/i.test(item.deadline.trim())
          ? item.deadline.trim()
          : null,
    }));

    const audioDeletedAt = incomingAudioDeletedAt || new Date().toISOString();

    return NextResponse.json({
      note: {
        purpose_summary: parsed.purpose_summary || "",
        main_points: parsed.main_points || [],
        decisions: parsed.decisions || [],
        open_questions: parsed.open_questions || [],
        action_items: normalizedActions,
        unclear_moments: normalizedUnclear,
      },
      audioDeletedAt,
      modelUsed: model,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate meeting note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
