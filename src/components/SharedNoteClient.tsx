"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { formatMeetingDate, formatShortTime, noteToMarkdown } from "@/lib/markdown";
import type { SharedMeetingPayload } from "@/lib/types";

export function SharedNoteClient({ payload }: { payload: SharedMeetingPayload }) {
  const { meeting, note, action_items, share } = payload;
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const mainPoints = Array.isArray(note.main_points) ? note.main_points : [];
  const decisions = Array.isArray(note.decisions) ? note.decisions : [];
  const openQuestions = Array.isArray(note.open_questions) ? note.open_questions : [];
  const unclearMoments = Array.isArray(note.unclear_moments) ? note.unclear_moments : [];

  function handleCopy() {
    navigator.clipboard.writeText(noteToMarkdown(meeting, note, action_items));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    const md = noteToMarkdown(meeting, note, action_items);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = meeting.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${safeName || "shared-meeting-note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">Zoom Note Taker</span>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              Read-Only Shared Note
            </span>
          </Link>

          <Link
            href="/login"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Host Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <article className="print-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          <div className="border-b border-slate-200 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {meeting.subject}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatMeetingDate(meeting.created_at)}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                  {meeting.title}
                </h1>
                {share.invited_emails.length > 0 && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Shared with: {share.invited_emails.join(", ")}
                  </p>
                )}
              </div>

              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy Markdown"}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> .md
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print / PDF
                </button>
              </div>
            </div>
          </div>

          {/* Audio Auto-Deleted Verification Banner */}
          <div className="border-b border-emerald-100 bg-emerald-50/80 px-6 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Audio deleted at {formatShortTime(note.audio_deleted_at)} — {note.audio_retention_note}
          </div>

          <div className="space-y-8 p-6 sm:p-8">
            <section>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Purpose &amp; Short Summary
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {note.purpose_summary}
              </p>
            </section>

            {decisions.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Decisions
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {decisions.map((d, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-medium text-slate-800"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {mainPoints.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Main Points
                </h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                  {mainPoints.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Action Items
              </h2>
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Task</th>
                      <th className="px-3.5 py-2.5">Owner</th>
                      <th className="px-3.5 py-2.5">Deadline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {action_items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3.5 py-2.5 text-xs font-semibold">
                          {item.completed ? (
                            <span className="text-emerald-700">Done</span>
                          ) : (
                            <span className="text-slate-500">Open</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-800">{item.task}</td>
                        <td className="px-3.5 py-2.5 text-xs">
                          {item.owner ? (
                            <span className="font-medium text-slate-800">{item.owner}</span>
                          ) : (
                            <span className="italic text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-xs">
                          {item.deadline ? (
                            <span className="font-medium text-slate-700">{item.deadline}</span>
                          ) : (
                            <span className="italic text-slate-400">No deadline stated</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {openQuestions.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Open Questions
                </h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                  {openQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </section>
            )}

            {unclearMoments.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Unclear Moments
                </h2>
                <div className="mt-3 space-y-2">
                  {unclearMoments.map((u, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-sm text-amber-950"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>{u}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Collapsed by default Full Transcript */}
          <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-4">
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
            >
              <span>
                Full Transcript <span className="font-normal text-slate-500">(Hidden by default)</span>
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
                {note.transcript || "No transcript available."}
              </div>
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
