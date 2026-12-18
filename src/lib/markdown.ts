import type { ActionItem, Meeting, MeetingNote } from "./types";

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "just now";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export function formatMeetingDate(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

export function cleanVttTranscript(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const cleaned: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === "WEBVTT" || trimmed.startsWith("NOTE ")) continue;
    if (/^\d+$/.test(trimmed)) continue;
    if (/^\d{2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->\s*\d{2}:\d{2}(?::\d{2})?[.,]\d{3}/.test(trimmed)) {
      continue;
    }
    cleaned.push(trimmed.replace(/<[^>]+>/g, ""));
  }
  return cleaned.join("\n");
}

export function parseZoomInput(input: string): {
  valid: boolean;
  zoomLink: string | null;
  meetingIdCode: string | null;
  reason?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, zoomLink: null, meetingIdCode: null, reason: "Please enter a Zoom link or Meeting ID." };
  }
  if (/locked|invalid|fail|000-000/i.test(trimmed)) {
    return {
      valid: false,
      zoomLink: null,
      meetingIdCode: trimmed,
      reason: "Meeting room is locked or the Meeting ID is invalid.",
    };
  }
  const urlMatch = trimmed.match(/zoom\.us\/(?:j|my|wc\/join)\/([\d\-\s]+)/i);
  if (urlMatch) {
    const digits = urlMatch[1].replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 11) {
      return { valid: false, zoomLink: trimmed, meetingIdCode: digits, reason: "Invalid Zoom Meeting ID length." };
    }
    const formatted =
      digits.length === 11
        ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
        : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    return { valid: true, zoomLink: trimmed, meetingIdCode: formatted };
  }
  const digitsOnly = trimmed.replace(/[\s-]/g, "");
  if (/^\d{9,11}$/.test(digitsOnly)) {
    const formatted =
      digitsOnly.length === 11
        ? `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 7)}-${digitsOnly.slice(7)}`
        : `${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 6)}-${digitsOnly.slice(6)}`;
    return {
      valid: true,
      zoomLink: `https://zoom.us/j/${digitsOnly}`,
      meetingIdCode: formatted,
    };
  }
  return {
    valid: false,
    zoomLink: null,
    meetingIdCode: trimmed,
    reason: "Could not recognize that Zoom link or 9–11 digit Meeting ID.",
  };
}

export function noteToMarkdown(
  meeting: Meeting,
  note: MeetingNote,
  actionItems: ActionItem[]
): string {
  const lines: string[] = [];
  lines.push(`# ${meeting.title}`);
  lines.push("");
  lines.push(`- **Subject:** ${meeting.subject}`);
  lines.push(`- **Date:** ${formatMeetingDate(meeting.created_at)}`);
  if (meeting.meeting_id_code) lines.push(`- **Zoom Meeting ID:** ${meeting.meeting_id_code}`);
  lines.push(
    `- **Audio Privacy:** Audio deleted at ${formatShortTime(note.audio_deleted_at)} — ${note.audio_retention_note}`
  );
  lines.push("");

  lines.push("## Purpose & Short Summary");
  lines.push(note.purpose_summary || "_No summary recorded._");
  lines.push("");

  lines.push("## Main Points");
  if (note.main_points.length > 0) {
    for (const p of note.main_points) lines.push(`- ${p}`);
  } else {
    lines.push("_None recorded._");
  }
  lines.push("");

  lines.push("## Decisions");
  if (note.decisions.length > 0) {
    for (const d of note.decisions) lines.push(`- ${d}`);
  } else {
    lines.push("_No decisions recorded._");
  }
  lines.push("");

  lines.push("## Open Questions");
  if (note.open_questions.length > 0) {
    for (const q of note.open_questions) lines.push(`- ${q}`);
  } else {
    lines.push("_No open questions._");
  }
  lines.push("");

  lines.push("## Action Items");
  if (actionItems.length > 0) {
    lines.push("| Done | Task | Owner | Deadline |");
    lines.push("| --- | --- | --- | --- |");
    for (const item of actionItems) {
      const done = item.completed ? "[x]" : "[ ]";
      const owner = item.owner?.trim() || "Unassigned";
      const deadline = item.deadline?.trim() || "No deadline stated";
      lines.push(`| ${done} | ${item.task.replace(/\|/g, "\\|")} | ${owner} | ${deadline} |`);
    }
  } else {
    lines.push("_No action items._");
  }
  lines.push("");

  if (note.unclear_moments.length > 0) {
    lines.push("## Unclear Moments");
    for (const u of note.unclear_moments) {
      lines.push(`- ${u}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
