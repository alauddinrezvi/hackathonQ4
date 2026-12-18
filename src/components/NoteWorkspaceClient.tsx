"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Mail,
  Plus,
  Printer,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMeetingDate, formatShortTime, noteToMarkdown } from "@/lib/markdown";
import type { ActionItem, Meeting, MeetingNote, MeetingShare, ShareStatus } from "@/lib/types";

interface NoteWorkspaceClientProps {
  userId: string;
  initialMeeting: Meeting;
  initialNote: MeetingNote;
  initialActionItems: ActionItem[];
  initialShare: MeetingShare | null;
}

function generateShareToken(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 14);
}

export function NoteWorkspaceClient({
  userId,
  initialMeeting,
  initialNote,
  initialActionItems,
  initialShare,
}: NoteWorkspaceClientProps) {
  const supabase = createClient();

  const [meeting, setMeeting] = useState<Meeting>(initialMeeting);
  const [note, setNote] = useState<MeetingNote>({
    ...initialNote,
    main_points: Array.isArray(initialNote.main_points) ? initialNote.main_points : [],
    decisions: Array.isArray(initialNote.decisions) ? initialNote.decisions : [],
    open_questions: Array.isArray(initialNote.open_questions) ? initialNote.open_questions : [],
    unclear_moments: Array.isArray(initialNote.unclear_moments) ? initialNote.unclear_moments : [],
  });
  const [actionItems, setActionItems] = useState<ActionItem[]>(initialActionItems);
  const [share, setShare] = useState<MeetingShare | null>(initialShare);

  // UI state
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [copiedMd, setCopiedMd] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false); // Collapsed by default!
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  function flashSaved() {
    setSaveState("saved");
    setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 1800);
  }

  async function saveTitle(nextTitle: string) {
    setSaveState("saving");
    setMeeting((m) => ({ ...m, title: nextTitle }));
    await supabase.from("meetings").update({ title: nextTitle }).eq("id", meeting.id);
    flashSaved();
  }

  async function patchNote(partial: Partial<MeetingNote>) {
    setSaveState("saving");
    const updated = { ...note, ...partial };
    setNote(updated);
    await supabase
      .from("meeting_notes")
      .update({
        purpose_summary: updated.purpose_summary,
        main_points: updated.main_points,
        decisions: updated.decisions,
        open_questions: updated.open_questions,
        unclear_moments: updated.unclear_moments,
        share_status: updated.share_status,
      })
      .eq("id", note.id);
    flashSaved();
  }

  async function ensureShareRecord(): Promise<MeetingShare> {
    if (share) return share;
    const { data: existing } = await supabase
      .from("meeting_shares")
      .select("*")
      .eq("meeting_id", meeting.id)
      .maybeSingle();
    if (existing) {
      setShare(existing as MeetingShare);
      return existing as MeetingShare;
    }
    const token = generateShareToken();
    const { data, error } = await supabase
      .from("meeting_shares")
      .insert({
        meeting_id: meeting.id,
        user_id: userId,
        token,
        invited_emails: [],
        allow_public_link: true,
      })
      .select("*")
      .single();
    if (!error && data) {
      setShare(data as MeetingShare);
      return data as MeetingShare;
    }
    const { data: retry } = await supabase
      .from("meeting_shares")
      .select("*")
      .eq("meeting_id", meeting.id)
      .maybeSingle();
    if (retry) {
      setShare(retry as MeetingShare);
      return retry as MeetingShare;
    }
    const fallback: MeetingShare = {
      meeting_id: meeting.id,
      user_id: userId,
      token,
      invited_emails: [],
      allow_public_link: true,
    };
    setShare(fallback);
    return fallback;
  }

  async function toggleShareStatus() {
    const nextStatus: ShareStatus = note.share_status === "draft" ? "shared" : "draft";
    if (nextStatus === "shared") {
      await ensureShareRecord();
    }
    await patchNote({ share_status: nextStatus });
  }

  async function openShareModal() {
    await ensureShareRecord();
    setShareModalOpen(true);
  }

  async function addInvitedEmail(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) return;
    const current = await ensureShareRecord();
    if (current.invited_emails.includes(cleaned)) {
      setNewEmail("");
      return;
    }
    const nextEmails = [...current.invited_emails, cleaned];
    setShare({ ...current, invited_emails: nextEmails });
    setNewEmail("");
    await supabase
      .from("meeting_shares")
      .update({ invited_emails: nextEmails })
      .eq("meeting_id", meeting.id);
    if (note.share_status === "draft") {
      await patchNote({ share_status: "shared" });
    }
  }

  async function removeInvitedEmail(emailToRemove: string) {
    if (!share) return;
    const nextEmails = share.invited_emails.filter((e) => e !== emailToRemove);
    setShare({ ...share, invited_emails: nextEmails });
    await supabase
      .from("meeting_shares")
      .update({ invited_emails: nextEmails })
      .eq("meeting_id", meeting.id);
  }

  async function togglePublicLink() {
    const current = await ensureShareRecord();
    const nextVal = !current.allow_public_link;
    setShare({ ...current, allow_public_link: nextVal });
    await supabase
      .from("meeting_shares")
      .update({ allow_public_link: nextVal })
      .eq("meeting_id", meeting.id);
  }

  // Array section helpers
  function updateListItem(
    field: "main_points" | "decisions" | "open_questions" | "unclear_moments",
    idx: number,
    value: string
  ) {
    const next = [...note[field]];
    next[idx] = value;
    setNote((n) => ({ ...n, [field]: next }));
  }

  async function commitList(
    field: "main_points" | "decisions" | "open_questions" | "unclear_moments",
    nextList?: string[]
  ) {
    const list = nextList ?? note[field];
    await patchNote({ [field]: list } as Partial<MeetingNote>);
  }

  async function addListItem(
    field: "main_points" | "decisions" | "open_questions" | "unclear_moments",
    defaultText: string
  ) {
    const next = [...note[field], defaultText];
    await commitList(field, next);
  }

  async function removeListItem(
    field: "main_points" | "decisions" | "open_questions" | "unclear_moments",
    idx: number
  ) {
    const next = note[field].filter((_, i) => i !== idx);
    await commitList(field, next);
  }

  // Action item helpers
  async function updateActionItem(id: string, patch: Partial<ActionItem>) {
    setSaveState("saving");
    setActionItems((items) => items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    await supabase.from("action_items").update(patch).eq("id", id);
    flashSaved();
  }

  async function addActionItem() {
    setSaveState("saving");
    const { data } = await supabase
      .from("action_items")
      .insert({
        meeting_id: meeting.id,
        user_id: userId,
        task: "New action item",
        owner: null,
        deadline: null,
        completed: false,
        position: actionItems.length,
      })
      .select("*")
      .single();
    if (data) {
      setActionItems((prev) => [...prev, data as ActionItem]);
    }
    flashSaved();
  }

  async function deleteActionItem(id: string) {
    setSaveState("saving");
    setActionItems((prev) => prev.filter((it) => it.id !== id));
    await supabase.from("action_items").delete().eq("id", id);
    flashSaved();
  }

  // Export handlers
  function handleCopyMarkdown() {
    const md = noteToMarkdown(meeting, note, actionItems);
    navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  }

  function handleDownloadMarkdown() {
    const md = noteToMarkdown(meeting, note, actionItems);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = meeting.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${safeName || "meeting-note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const shareUrl =
    typeof window !== "undefined" && share
      ? `${window.location.origin}/share/${share.token}`
      : share
        ? `/share/${share.token}`
        : "";

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Top Back & Save Status */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Dashboard
        </Link>

        <div className="flex items-center gap-2 text-xs">
          {saveState === "saving" && <span className="text-slate-500">Saving changes...</span>}
          {saveState === "saved" && (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>
      </div>

      {/* Main Note Document Card */}
      <article className="print-card mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        {/* Header & Action Toolbar */}
        <div className="border-b border-slate-200 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {meeting.subject}
                </span>
                <button
                  type="button"
                  onClick={toggleShareStatus}
                  title="Click to toggle Draft / Shared status"
                  className={`no-print inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition cursor-pointer ${
                    note.share_status === "shared"
                      ? "border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {note.share_status === "shared" ? "Shared" : "Draft"}
                </button>
                <span className="text-xs text-slate-400">
                  {formatMeetingDate(meeting.created_at)}
                </span>
                {meeting.meeting_id_code && (
                  <span className="font-mono text-xs text-slate-400">
                    Zoom ID: {meeting.meeting_id_code}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={meeting.title}
                onChange={(e) => setMeeting((m) => ({ ...m, title: e.target.value }))}
                onBlur={(e) => saveTitle(e.target.value)}
                aria-label="Meeting title"
                className="mt-2.5 w-full rounded-lg border border-transparent bg-transparent px-1 -mx-1 text-2xl font-bold tracking-tight text-slate-900 outline-none transition hover:border-slate-200 focus:border-indigo-400 focus:bg-white"
              />
            </div>

            {/* Export & Share Toolbar */}
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                {copiedMd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Markdown
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> .md
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
              <button
                type="button"
                onClick={openShareModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </button>
            </div>
          </div>
        </div>

        {/* Verified Ephemeral Audio Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/80 px-6 py-3 text-xs font-medium text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Audio deleted at {formatShortTime(note.audio_deleted_at)} — {note.audio_retention_note}
          </span>
          <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            Verified Ephemeral
          </span>
        </div>

        {/* Structured Editable Sections */}
        <div className="space-y-8 p-6 sm:p-8">
          {/* 1. Purpose & Short Summary */}
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Purpose &amp; Short Summary
            </h2>
            <textarea
              rows={3}
              value={note.purpose_summary}
              onChange={(e) => setNote((n) => ({ ...n, purpose_summary: e.target.value }))}
              onBlur={(e) => patchNote({ purpose_summary: e.target.value })}
              className="mt-2 w-full rounded-xl border border-transparent bg-slate-50/60 p-3 text-sm leading-relaxed text-slate-800 outline-none transition hover:border-slate-200 focus:border-indigo-400 focus:bg-white"
            />
          </section>

          {/* 2. Decisions */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Decisions (Exact Numbers, Names &amp; Dates)
              </h2>
              <button
                type="button"
                onClick={() => addListItem("decisions", "")}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add decision
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {note.decisions.map((dec, idx) => (
                <div
                  key={idx}
                  className="group flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-indigo-600" />
                  <input
                    type="text"
                    value={dec}
                    placeholder="Record exact decision..."
                    onChange={(e) => updateListItem("decisions", idx, e.target.value)}
                    onBlur={() => commitList("decisions")}
                    className="flex-1 bg-transparent text-sm font-medium text-slate-800 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem("decisions", idx)}
                    className="no-print text-slate-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {note.decisions.length === 0 && (
                <p className="text-xs italic text-slate-400">No decisions recorded.</p>
              )}
            </div>
          </section>

          {/* 3. Main Points */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Main Points
              </h2>
              <button
                type="button"
                onClick={() => addListItem("main_points", "")}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add point
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {note.main_points.map((pt, idx) => (
                <li key={idx} className="group flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                  <input
                    type="text"
                    value={pt}
                    placeholder="Main point..."
                    onChange={(e) => updateListItem("main_points", idx, e.target.value)}
                    onBlur={() => commitList("main_points")}
                    className="flex-1 rounded-md border border-transparent px-1.5 py-0.5 text-sm text-slate-700 outline-none hover:border-slate-200 focus:border-indigo-400 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem("main_points", idx)}
                    className="no-print mt-1 text-slate-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* 4. Action Items */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Action Items (Stated Owners &amp; Deadlines Only)
              </h2>
              <button
                type="button"
                onClick={addActionItem}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add action item
              </button>
            </div>

            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="w-10 px-3 py-2.5">Done</th>
                    <th className="px-3 py-2.5">Task</th>
                    <th className="w-40 px-3 py-2.5">Owner</th>
                    <th className="w-44 px-3 py-2.5">Deadline</th>
                    <th className="no-print w-10 px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {actionItems.map((item) => (
                    <tr key={item.id} className="group hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={(e) =>
                            updateActionItem(item.id, { completed: e.target.checked })
                          }
                          className="mt-1 h-4 w-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="text"
                          value={item.task}
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) =>
                                a.id === item.id ? { ...a, task: e.target.value } : a
                              )
                            )
                          }
                          onBlur={(e) => updateActionItem(item.id, { task: e.target.value })}
                          className={`w-full bg-transparent text-sm outline-none ${
                            item.completed ? "text-slate-400 line-through" : "text-slate-800"
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="text"
                          value={item.owner || ""}
                          placeholder="Unassigned"
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) =>
                                a.id === item.id ? { ...a, owner: e.target.value } : a
                              )
                            )
                          }
                          onBlur={(e) =>
                            updateActionItem(item.id, {
                              owner: e.target.value.trim() || null,
                            })
                          }
                          className={`w-full bg-transparent text-xs outline-none placeholder:italic placeholder:text-slate-400 ${
                            item.owner ? "font-medium text-slate-800" : "italic text-slate-400"
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="text"
                          value={item.deadline || ""}
                          placeholder="No deadline stated"
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) =>
                                a.id === item.id ? { ...a, deadline: e.target.value } : a
                              )
                            )
                          }
                          onBlur={(e) =>
                            updateActionItem(item.id, {
                              deadline: e.target.value.trim() || null,
                            })
                          }
                          className={`w-full bg-transparent text-xs outline-none placeholder:italic placeholder:text-slate-400 ${
                            item.deadline ? "font-medium text-slate-700" : "italic text-slate-400"
                          }`}
                        />
                      </td>
                      <td className="no-print px-2 py-2 align-top">
                        <button
                          type="button"
                          onClick={() => deleteActionItem(item.id)}
                          className="text-slate-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {actionItems.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-4 text-center text-xs italic text-slate-400">
                        No action items recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. Open Questions */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Open Questions
              </h2>
              <button
                type="button"
                onClick={() => addListItem("open_questions", "")}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add question
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {note.open_questions.map((q, idx) => (
                <li key={idx} className="group flex items-start gap-2.5">
                  <span className="mt-0.5 text-xs font-bold text-indigo-500">?</span>
                  <input
                    type="text"
                    value={q}
                    placeholder="Open question..."
                    onChange={(e) => updateListItem("open_questions", idx, e.target.value)}
                    onBlur={() => commitList("open_questions")}
                    className="flex-1 rounded-md border border-transparent px-1.5 py-0.5 text-sm text-slate-700 outline-none hover:border-slate-200 focus:border-indigo-400 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeListItem("open_questions", idx)}
                    className="no-print mt-1 text-slate-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
              {note.open_questions.length === 0 && (
                <p className="text-xs italic text-slate-400">No open questions.</p>
              )}
            </ul>
          </section>

          {/* 6. Unclear Moments */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Unclear Moments
              </h2>
              <button
                type="button"
                onClick={() => addListItem("unclear_moments", "[Unclear — needs host check] ")}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Flag unclear item
              </button>
            </div>

            {note.unclear_moments.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {note.unclear_moments.map((u, idx) => (
                  <div
                    key={idx}
                    className="group flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <input
                      type="text"
                      value={u}
                      onChange={(e) => updateListItem("unclear_moments", idx, e.target.value)}
                      onBlur={() => commitList("unclear_moments")}
                      className="flex-1 bg-transparent text-sm text-amber-950 outline-none"
                    />
                    <button
                      type="button"
                      title="Resolve & remove"
                      onClick={() => removeListItem("unclear_moments", idx)}
                      className="no-print rounded px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-200/70 cursor-pointer"
                    >
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                No unclear moments flagged — everything was heard clearly.
              </p>
            )}
          </section>
        </div>

        {/* Optional Full Transcript — Collapsed/Hidden by Default */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
          >
            <span>
              Full Transcript{" "}
              <span className="font-normal text-slate-500">(Hidden by default)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-indigo-600">
              {showTranscript ? (
                <>
                  Hide Full Transcript <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Show Full Transcript <ChevronDown className="h-4 w-4" />
                </>
              )}
            </span>
          </button>

          {showTranscript && (
            <div className="mt-4 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
              {note.transcript || "No transcript stored for this session."}
            </div>
          )}
        </div>
      </article>

      {/* Share Modal */}
      {shareModalOpen && share && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Share Meeting Note
              </h3>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Share a clean read-only link so people who missed the call can catch up without
              watching a recording.
            </p>

            {/* Public Read-Only Link Toggle */}
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Read-only share link
                </span>
                <button
                  type="button"
                  onClick={togglePublicLink}
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold transition cursor-pointer ${
                    share.allow_public_link
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {share.allow_public_link ? "Enabled" : "Disabled"}
                </button>
              </div>

              {share.allow_public_link && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(shareUrl);
                      setCopiedShareLink(true);
                      setTimeout(() => setCopiedShareLink(false), 1800);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {copiedShareLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedShareLink ? "Copied" : "Copy"}
                  </button>
                  <Link
                    href={`/share/${share.token}`}
                    target="_blank"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {/* Invited People List */}
            <div className="mt-5">
              <label className="block text-xs font-semibold text-slate-800">
                Invited People
              </label>
              <form onSubmit={addInvitedEmail} className="mt-2 flex gap-2">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-200 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Invite
                </button>
              </form>

              <div className="mt-3 flex flex-wrap gap-2">
                {share.invited_emails.map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                  >
                    {em}
                    <button
                      type="button"
                      onClick={() => removeInvitedEmail(em)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {share.invited_emails.length === 0 && (
                  <span className="text-xs italic text-slate-400">No attendees added yet.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
