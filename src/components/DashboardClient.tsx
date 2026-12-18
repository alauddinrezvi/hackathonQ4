"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckSquare,
  Clock,
  Link2,
  Plus,
  ShieldCheck,
  Trash2,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { UPCOMING_ZOOM_EVENTS } from "@/lib/samples";
import { formatMeetingDate, formatShortTime, parseZoomInput } from "@/lib/markdown";

export interface DashboardMeetingRow {
  id: string;
  title: string;
  subject: string;
  meeting_id_code: string | null;
  source_type: string;
  created_at: string;
  share_status: "draft" | "shared";
  audio_deleted_at: string;
  purpose_summary: string;
  action_total: number;
  action_done: number;
}

export function DashboardClient({
  initialMeetings,
}: {
  initialMeetings: DashboardMeetingRow[];
}) {
  const router = useRouter();
  const [meetings, setMeetings] = useState<DashboardMeetingRow[]>(initialMeetings);
  const [zoomInput, setZoomInput] = useState("");
  const [joinAlert, setJoinAlert] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleQuickJoin(e: React.FormEvent) {
    e.preventDefault();
    setJoinAlert(null);
    if (!zoomInput.trim()) {
      router.push("/meetings/new");
      return;
    }
    const parsed = parseZoomInput(zoomInput);
    if (!parsed.valid) {
      setJoinAlert(
        `Could not join — your meeting continues uninterrupted. (${parsed.reason || "Invalid Zoom link or Meeting ID"})`
      );
      return;
    }
    const params = new URLSearchParams({
      zoom: parsed.zoomLink || zoomInput.trim(),
      code: parsed.meetingIdCode || "",
    });
    router.push(`/meetings/new?${params.toString()}`);
  }

  function handleSimulateFailedJoin() {
    setJoinAlert(
      "Could not join — your meeting continues uninterrupted. The Zoom room appears locked or the Meeting ID is invalid. You can retry anytime or capture audio/transcript directly."
    );
  }

  async function handleDeleteMeeting(id: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDeletingId(id);
    const supabase = createClient();
    const { error } = await supabase.from("meetings").delete().eq("id", id);
    if (!error) {
      setMeetings((prev) => prev.filter((m) => m.id !== id));
    }
    setDeletingId(null);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Host Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Join any Zoom meeting as a visible Note Taker, or review and share your recent notes.
          </p>
        </div>
        <Link
          href="/meetings/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Start Meeting Session
        </Link>
      </div>

      {/* Quick Join Card */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Video className="h-4.5 w-4.5 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Join or Capture Any Zoom Meeting
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSimulateFailedJoin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100 cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Simulate Failed Join
          </button>
        </div>

        <form onSubmit={handleQuickJoin} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={zoomInput}
              onChange={(e) => {
                setZoomInput(e.target.value);
                if (joinAlert) setJoinAlert(null);
              }}
              placeholder="Paste Zoom link (https://zoom.us/j/84291043318) or 9–11 digit Meeting ID..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
          >
            Join as Note Taker
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Non-blocking Graceful Join Failure Alert */}
        {joinAlert && (
          <div
            role="status"
            className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold text-amber-950">
                  Could not join — your meeting continues uninterrupted
                </p>
                <p className="mt-0.5 text-xs text-amber-800">{joinAlert}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/meetings/new?simulateFail=1"
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Open Capture Anyway
              </Link>
              <button
                type="button"
                onClick={() => setJoinAlert(null)}
                className="text-xs font-medium text-amber-700 hover:text-amber-950 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Main Two-Column Workspace */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Upcoming Calendar Events */}
        <section className="lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-indigo-600" />
              Upcoming Zoom Calendar Events
            </h2>
            <span className="text-xs text-slate-500">{UPCOMING_ZOOM_EVENTS.length} scheduled</span>
          </div>

          <div className="mt-3 space-y-3">
            {UPCOMING_ZOOM_EVENTS.map((evt) => {
              const params = new URLSearchParams({
                title: evt.title,
                subject: evt.subject,
                zoom: evt.zoomLink,
                code: evt.meetingIdCode,
              });
              return (
                <div
                  key={evt.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-indigo-200"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {evt.subject}
                      </span>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{evt.title}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {evt.timeLabel} · {evt.duration}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          ID: {evt.meetingIdCode}
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/meetings/new?${params.toString()}`}
                      className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
                    >
                      Join
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Meetings */}
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Meetings &amp; Notes</h2>
            <span className="text-xs text-slate-500">{meetings.length} total</span>
          </div>

          {meetings.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-800">No meeting notes yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Join a Zoom meeting, upload audio, paste a transcript, or run a 1-click sample.
              </p>
              <Link
                href="/meetings/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" /> New Meeting
              </Link>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {meetings.map((m) => (
                <Link
                  key={m.id}
                  href={`/meetings/${m.id}`}
                  className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-indigo-300 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {m.subject}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            m.share_status === "shared"
                              ? "border border-indigo-200 bg-indigo-50 text-indigo-700"
                              : "border border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {m.share_status === "shared" ? "Shared" : "Draft"}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatMeetingDate(m.created_at)}
                        </span>
                      </div>

                      <h3 className="mt-2 truncate text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                        {m.title}
                      </h3>

                      {m.purpose_summary && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {m.purpose_summary}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Audio deleted at {formatShortTime(m.audio_deleted_at)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <CheckSquare className="h-3.5 w-3.5" />
                          {m.action_done}/{m.action_total} action items
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      title="Delete meeting"
                      disabled={deletingId === m.id}
                      onClick={(e) => handleDeleteMeeting(m.id, e)}
                      className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
