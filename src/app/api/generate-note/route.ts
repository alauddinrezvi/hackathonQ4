import { NextRequest, NextResponse } from "next/server";
import type OpenAI from "openai";
import {
  describeError,
  getAiProviders,
  NO_PROVIDER_ERROR,
  type AiProvider,
} from "@/lib/ai-provider";

export const runtime = "nodejs";
export const maxDuration = 60;

const UNCLEAR_PREFIX = "[Unclear — needs host check]";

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
6. Unclear Moments: Whenever the transcript contains muffled audio, crosstalk, unintelligible segments, conflicting numbers, or ambiguous references, list each one explicitly prefixed with "[Unclear — needs host check] " and explain exactly what needs host verification. Never invent missing details. If everything was completely clear, return an empty array.
7. Use ONLY information present in the transcript. Do not add facts, names, numbers, or dates that were not spoken.`;

const JSON_SHAPE_INSTRUCTIONS = `Respond with ONLY a single valid JSON object (no markdown, no code fences, no commentary) with exactly these keys:
{
  "purpose_summary": string,            // 2–3 factual sentences
  "main_points": string[],
  "decisions": string[],                // keep exact numbers, names and dates as spoken
  "open_questions": string[],
  "action_items": [                     // owner/deadline are null unless explicitly stated
    { "task": string, "owner": string | null, "deadline": string | null }
  ],
  "unclear_moments": string[]           // each starts with "[Unclear — needs host check] "
}
Use [] for any list with no items.`;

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

type JsonObject = Record<string, unknown>;

function isObject(v: unknown): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Parse model output that may include code fences or surrounding text. */
function parseModelJson(raw: string): JsonObject {
  const stripped = raw
    .trim()
    .replace(/^\`\`\`(?:json)?\s*/i, "")
    .replace(/\`\`\`\s*$/i, "")
    .trim();
  const candidates = [stripped];
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start !== -1 && end > start) candidates.push(stripped.slice(start, end + 1));

  for (const c of candidates) {
    try {
      const parsed: unknown = JSON.parse(c);
      if (isObject(parsed)) return parsed;
    } catch {
      // try next candidate
    }
  }
  throw new Error("The AI response was not valid JSON.");
}

function textOf(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (isObject(v)) {
    for (const k of ["text", "point", "decision", "question", "item", "description", "moment", "task"]) {
      if (typeof v[k] === "string") return (v[k] as string).trim();
    }
  }
  return "";
}

function toStringList(v: unknown): string[] {
  if (typeof v === "string") {
    return v
      .split(/\n+/)
      .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
      .filter(Boolean);
  }
  if (!Array.isArray(v)) return [];
  return v.map(textOf).filter(Boolean);
}

function firstDefined(obj: JsonObject, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

const EMPTY_OWNER = /^(unassigned|none|null|n\/a|na|unknown|tbd|not stated|not specified)$/i;
const EMPTY_DEADLINE =
  /^(none|null|no deadline|no deadline stated|n\/a|na|unknown|tbd|not stated|not specified)$/i;

function normalizeOwner(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s && !EMPTY_OWNER.test(s) ? s : null;
}

function normalizeDeadline(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s && !EMPTY_DEADLINE.test(s) ? s : null;
}

/** Rigorously normalize any provider output into the app's note shape. */
function normalizeNote(obj: JsonObject) {
  let purposeSummary = textOf(firstDefined(obj, ["purpose_summary", "purposeSummary"]));
  if (!purposeSummary) {
    const purpose = textOf(obj.purpose);
    const summary = textOf(obj.summary);
    purposeSummary = [purpose, summary].filter(Boolean).join(" ");
  }

  const rawActions = firstDefined(obj, ["action_items", "actionItems"]);
  const actionItems = (Array.isArray(rawActions) ? rawActions : [])
    .map((a) => {
      if (typeof a === "string") {
        return { task: a.trim(), owner: null, deadline: null };
      }
      if (!isObject(a)) return null;
      const task = textOf(firstDefined(a, ["task", "action", "description", "text", "item"]));
      if (!task) return null;
      return {
        task,
        owner: normalizeOwner(firstDefined(a, ["owner", "assignee", "assigned_to"])),
        deadline: normalizeDeadline(firstDefined(a, ["deadline", "due", "due_date", "dueDate"])),
      };
    })
    .filter((a): a is { task: string; owner: string | null; deadline: string | null } => a !== null);

  const unclearMoments = toStringList(
    firstDefined(obj, ["unclear_moments", "unclearMoments", "unclear_items", "unclearItems"])
  ).map((u) => {
    if (u.startsWith(UNCLEAR_PREFIX)) return u;
    return `${UNCLEAR_PREFIX} ${u.replace(/^\[?Unclear[^\]]*\]?\s*[:—-]?\s*/i, "")}`.trim();
  });

  return {
    purpose_summary: purposeSummary,
    main_points: toStringList(firstDefined(obj, ["main_points", "mainPoints", "key_points"])),
    decisions: toStringList(obj.decisions),
    open_questions: toStringList(firstDefined(obj, ["open_questions", "openQuestions"])),
    action_items: actionItems,
    unclear_moments: unclearMoments,
  };
}

async function generateWithProvider(
  provider: AiProvider,
  title: string,
  subject: string,
  transcript: string
): Promise<{ note: ReturnType<typeof normalizeNote>; model: string }> {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\n${JSON_SHAPE_INSTRUCTIONS}` },
    {
      role: "user",
      content: `Meeting Title: ${title}
Subject: ${subject}

Transcript:
${transcript}`,
    },
  ];

  let lastError: unknown = null;
  for (const model of provider.chatModels) {
    try {
      const completion = await provider.client.chat.completions.create(
        provider.name === "openai"
          ? {
              model,
              temperature: 0.1,
              response_format: { type: "json_schema", json_schema: NOTE_JSON_SCHEMA },
              messages,
            }
          : {
              model,
              temperature: 0.1,
              response_format: { type: "json_object" },
              messages,
            }
      );

      const rawContent = completion.choices[0]?.message?.content;
      if (!rawContent) {
        throw new Error(`${provider.name} (${model}) returned an empty response.`);
      }

      const note = normalizeNote(parseModelJson(rawContent));
      if (!note.purpose_summary && note.main_points.length === 0 && note.decisions.length === 0) {
        throw new Error(`${provider.name} (${model}) returned an empty note.`);
      }
      return { note, model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${provider.name} chat generation failed.`);
}

export async function POST(req: NextRequest) {
  try {
    const providers = getAiProviders();
    if (providers.length === 0) {
      return NextResponse.json({ error: NO_PROVIDER_ERROR }, { status: 500 });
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

    let note: ReturnType<typeof normalizeNote> | null = null;
    let modelUsed = "";
    let providerUsed = "";
    const errors: string[] = [];

    for (const provider of providers) {
      try {
        const out = await generateWithProvider(provider, title, subject, transcript);
        note = out.note;
        modelUsed = out.model;
        providerUsed = provider.name;
        break;
      } catch (err) {
        errors.push(`${provider.name}: ${describeError(err)}`);
      }
    }

    if (!note) {
      throw new Error(`Failed to generate meeting note (${errors.join(" | ")}).`);
    }

    // No audio is handled by this route; the transcription step's verified deletion
    // timestamp is passed through, otherwise record when the note was drafted.
    const audioDeletedAt = incomingAudioDeletedAt || new Date().toISOString();

    return NextResponse.json({
      note,
      audioDeletedAt,
      modelUsed,
      providerUsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate meeting note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
