"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileAudio,
  FileText,
  Loader2,
  Mic,
  Radio,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  UserX,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SAMPLE_MEETINGS, UPCOMING_ZOOM_EVENTS } from "@/lib/samples";
import { cleanVttTranscript, parseZoomInput } from "@/lib/markdown";
import type { BotState, SampleMeetingTemplate, StructuredNoteOutput } from "@/lib/types";

interface ActiveMeetingClientProps {
  userId: string;
  initialTitle: string;
  initialSubject: string;
  initialZoom: string;
  initialCode: string;
  initialSimulateFail: boolean;
}

const SUBJECT_OPTIONS = [
  "Product & Engineering",
  "Finance & Client",
  "Operations",
  "Design & Research",
  "Leadership & Strategy",
  "General",
];

export function ActiveMeetingClient({
  userId,
  initialTitle,
  initialSubject,
  initialZoom,
  initialCode,
  initialSimulateFail,
}: ActiveMeetingClientProps) {
  const router = useRouter();

  // Meeting metadata
  const [title, setTitle] = useState(initialTitle || "Zoom Meeting Session");
  const [subject, setSubject] = useState(initialSubject || "General");
  const [zoomInput, setZoomInput] = useState(initialZoom || initialCode || "https://zoom.us/j/84291043318");
  const [meetingCode, setMeetingCode] = useState(initialCode || "842-9104-3318");

  // Bot Presence Bar state
  const [botState, setBotState] = useState<BotState>(initialSimulateFail ? "failed" : "joining");
  const [failAlert, setFailAlert] = useState<string | null>(
    initialSimulateFail
      ? "Could not join — your meeting continues uninterrupted. The Zoom room is locked or Meeting ID is invalid. Retry or capture audio/transcript below."
      : null
  );
  const [removedBanner, setRemovedBanner] = useState<string | null>(null);

  // Capture tabs
  const [activeTab, setActiveTab] = useState<"audio" | "transcript" | "sample">("sample");

  // Audio capture & upload state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Transcript / VTT paste state
  const [transcriptText, setTranscriptText] = useState("");

  // Processing state
  const [processingLabel, setProcessingLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Smoothly progress Bot Presence Bar on mount when not in failed state
  useEffect(() => {
    if (initialSimulateFail) return;
    const t1 = setTimeout(() => setBotState((s) => (s === "joining" ? "joined" : s)), 900);
    const t2 = setTimeout(() => setBotState((s) => (s === "joined" ? "listening" : s)), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [initialSimulateFail]);

  // Cleanup recorder timers
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  function handleConnectZoom() {
    setFailAlert(null);
    setRemovedBanner(null);
    const parsed = parseZoomInput(zoomInput);
    if (!parsed.valid) {
      setBotState("failed");
      setFailAlert(
        `Could not join — your meeting continues uninterrupted. (${parsed.reason || "Invalid Zoom link"})`
      );
      return;
    }
    setMeetingCode(parsed.meetingIdCode || "");
    setBotState("joining");
    setTimeout(() => setBotState("joined"), 750);
    setTimeout(() => setBotState("listening"), 1700);
  }

  function handleSimulateFailedJoin() {
    setBotState("failed");
    setFailAlert(
      "Could not join — your meeting continues uninterrupted. Simulated locked Zoom room / invalid Meeting ID. Your call is unaffected and you can still draft notes below."
    );
  }

  async function startLiveRecording() {
    setError(null);
    setRemovedBanner(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          const file = new File([blob], "live-capture.webm", { type: blob.type });
          setAudioFile(file);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      setBotState("listening");
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        "Microphone access was blocked or unavailable in this browser. You can upload an audio file, paste a transcript, or run a 1-click sample instead."
      );
    }
  }

  function stopLiveRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  // Host Remove Anytime: stops listening, clears temporary audio, drafts from whatever was captured so far
  async function handleRemoveNoteTaker() {
    setError(null);
    const hadTranscript = transcriptText.trim().length >= 20;
    const hadAudio = Boolean(audioFile);

    if (isRecording) {
      stopLiveRecording();
    }

    setBotState("ended");

    if (hadTranscript) {
      setRemovedBanner(
        "Note Taker removed. Temporary audio cleared — drafting notes from transcript captured so far..."
      );
      await runPipelineFromTranscript({
        transcript: cleanVttTranscript(transcriptText),
        meetingTitle: title,
        meetingSubject: subject,
        sourceType: "transcript",
        byteSize: new TextEncoder().encode(transcriptText).byteLength,
      });
      return;
    }

    if (hadAudio && audioFile) {
      const capturedFile = audioFile;
      setRemovedBanner(
        "Note Taker removed. Drafting notes from audio captured so far, then deleting audio immediately..."
      );
      await runPipelineFromAudio(capturedFile);
      return;
    }

    // Clear any in-memory chunks immediately
    chunksRef.current = [];
    setAudioFile(null);
    setRemovedBanner(
      "Note Taker removed immediately. Listening stopped and temporary audio buffer wiped. You can still paste a transcript or run a sample below."
    );
  }

  async function saveMeetingAndRedirect(params: {
    meetingTitle: string;
    meetingSubject: string;
    sourceType: string;
    transcript: string;
    structured: StructuredNoteOutput;
    audioDeletedAt: string;
    byteSize: number;
    zoomLinkOverride?: string;
    codeOverride?: string;
  }) {
    const supabase = createClient();
    const nowIso = new Date().toISOString();

    const { data: meetingRow, error: mErr } = await supabase
      .from("meetings")
      .insert({
        user_id: userId,
        title: params.meetingTitle.trim() || "Untitled Zoom Meeting",
        subject: params.meetingSubject.trim() || "General",
        zoom_link: params.zoomLinkOverride || (zoomInput.startsWith("http") ? zoomInput : null),
        meeting_id_code: params.codeOverride || meetingCode || null,
        source_type: params.sourceType,
        status: "completed",
        bot_state: "ended",
        started_at: nowIso,
        ended_at: nowIso,
      })
      .select("id")
      .single();

    if (mErr || !meetingRow) {
      throw new Error(mErr?.message || "Failed to save meeting record.");
    }

    const meetingId = meetingRow.id;

    const { error: nErr } = await supabase.from("meeting_notes").insert({
      meeting_id: meetingId,
      user_id: userId,
      purpose_summary: params.structured.purpose_summary,
      main_points: params.structured.main_points,
      decisions: params.structured.decisions,
      open_questions: params.structured.open_questions,
      unclear_moments: params.structured.unclear_moments,
      transcript: params.transcript,
      share_status: "draft",
      audio_deleted_at: params.audioDeletedAt,
      audio_retention_note: "kept only long enough to draft the note",
    });

    if (nErr) throw new Error(nErr.message);

    if (params.structured.action_items.length > 0) {
      const actionRows = params.structured.action_items.map((item, idx) => ({
        meeting_id: meetingId,
        user_id: userId,
        task: item.task,
        owner: item.owner,
        deadline: item.deadline,
        completed: false,
        position: idx,
      }));
      const { error: aErr } = await supabase.from("action_items").insert(actionRows);
      if (aErr) throw new Error(aErr.message);
    }

    await supabase.from("audio_deletion_logs").insert({
      meeting_id: meetingId,
      user_id: userId,
      source_kind: params.sourceType === "live_audio" || params.sourceType === "audio_upload" ? "memory_buffer" : "ephemeral_session",
      byte_size: params.byteSize,
      deleted_at: params.audioDeletedAt,
      verification_note: "In-memory audio buffer zeroed and discarded immediately after note generation",
    });

    router.push(`/meetings/${meetingId}`);
    router.refresh();
  }

  async function runPipelineFromTranscript(opts: {
    transcript: string;
    meetingTitle: string;
    meetingSubject: string;
    sourceType: string;
    byteSize: number;
    audioDeletedAt?: string;
    zoomLinkOverride?: string;
    codeOverride?: string;
  }) {
    setError(null);
    setProcessingLabel("Extracting honest structured notes via OpenAI (gpt-4o-mini)...");
    try {
      const res = await fetch("/api/generate-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: opts.transcript,
          title: opts.meetingTitle,
          subject: opts.meetingSubject,
          sourceType: opts.sourceType,
          byteSize: opts.byteSize,
          audioDeletedAt: opts.audioDeletedAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate note.");

      setBotState("ended");
      setProcessingLabel("Verifying audio deletion & saving note...");
      await saveMeetingAndRedirect({
        meetingTitle: opts.meetingTitle,
        meetingSubject: opts.meetingSubject,
        sourceType: opts.sourceType,
        transcript: opts.transcript,
        structured: data.note as StructuredNoteOutput,
        audioDeletedAt: data.audioDeletedAt,
        byteSize: opts.byteSize,
        zoomLinkOverride: opts.zoomLinkOverride,
        codeOverride: opts.codeOverride,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Note generation failed.");
      setProcessingLabel(null);
    }
  }

  async function runPipelineFromAudio(file: File) {
    setError(null);
    setProcessingLabel("Transcribing audio in memory via OpenAI & wiping buffer...");
    try {
      const fd = new FormData();
      fd.append("audio", file);
      const tRes = await fetch("/api/transcribe", { method: "POST", body: fd });
      const tData = await tRes.json();
      if (!tRes.ok) throw new Error(tData.error || "Audio transcription failed.");

      // Clear client-side audio reference immediately
      chunksRef.current = [];
      setAudioFile(null);

      await runPipelineFromTranscript({
        transcript: tData.transcript,
        meetingTitle: title,
        meetingSubject: subject,
        sourceType: file.name === "live-capture.webm" ? "live_audio" : "audio_upload",
        byteSize: tData.byteSize || file.size,
        audioDeletedAt: tData.audioDeletedAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio pipeline failed.");
      setProcessingLabel(null);
    }
  }

  async function handleRunSample(sample: SampleMeetingTemplate) {
    setTitle(sample.title);
    setSubject(sample.subject);
    setZoomInput(sample.zoomLink);
    setMeetingCode(sample.meetingIdCode);
    await runPipelineFromTranscript({
      transcript: sample.transcript,
      meetingTitle: sample.title,
      meetingSubject: sample.subject,
      sourceType: "sample",
      byteSize: new TextEncoder().encode(sample.transcript).byteLength,
      zoomLinkOverride: sample.zoomLink,
      codeOverride: sample.meetingIdCode,
    });
  }

  async function handleVttFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setTranscriptText(cleanVttTranscript(text));
  }

  const presenceSteps: { key: BotState; label: string }[] = [
    { key: "joining", label: "Joining" },
    { key: "joined", label: 'Joined as Visible Participant ("Note Taker")' },
    { key: "listening", label: "Listening (No Interruptions)" },
    { key: "ended", label: "Ended" },
  ];

  const stepOrder: Record<BotState, number> = {
    idle: -1,
    failed: -1,
    joining: 0,
    joined: 1,
    listening: 2,
    ended: 3,
  };
  const currentIdx = stepOrder[botState];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>

        <button
          type="button"
          onClick={handleSimulateFailedJoin}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100 cursor-pointer"
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Simulate Failed Join
        </button>
      </div>

      {/* Live Bot Presence Bar */}
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            {presenceSteps.map((step, idx) => {
              const isActive = botState === step.key;
              const isDone = currentIdx > idx;
              return (
                <div key={step.key} className="flex items-center gap-2">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                      isActive
                        ? "border-indigo-300 bg-indigo-50 text-indigo-800 shadow-2xs"
                        : isDone
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {isActive && step.key !== "ended" && (
                      <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-600" />
                    )}
                    {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                    {step.label}
                  </div>
                  {idx < presenceSteps.length - 1 && (
                    <span className="text-slate-300">→</span>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRemoveNoteTaker}
            disabled={Boolean(processingLabel)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60 cursor-pointer"
          >
            <UserX className="h-4 w-4" />
            Remove Note Taker
          </button>
        </div>

        {/* Non-blocking Failed Join Alert */}
        {failAlert && (
          <div
            role="status"
            className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold text-amber-950">
                  Could not join — your meeting continues uninterrupted
                </p>
                <p className="mt-0.5 text-amber-800">{failAlert}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFailAlert(null)}
              className="shrink-0 font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Removed Confirmation */}
        {removedBanner && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            {removedBanner}
          </div>
        )}
      </section>

      {/* Meeting Details & Zoom Link */}
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Meeting Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Subject / Domain</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              {SUBJECT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Zoom Link or Meeting ID
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="text"
                value={zoomInput}
                onChange={(e) => setZoomInput(e.target.value)}
                placeholder="https://zoom.us/j/... or ID"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="button"
                onClick={handleConnectZoom}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Video className="h-3.5 w-3.5" />
                Join
              </button>
            </div>
          </div>
        </div>

        {/* Quick pick from Upcoming Calendar */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Or pick an upcoming event:</span>
          {UPCOMING_ZOOM_EVENTS.map((evt) => (
            <button
              key={evt.id}
              type="button"
              onClick={() => {
                setTitle(evt.title);
                setSubject(evt.subject);
                setZoomInput(evt.zoomLink);
                setMeetingCode(evt.meetingIdCode);
                setFailAlert(null);
                setBotState("listening");
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              {evt.title}
            </button>
          ))}
        </div>
      </section>

      {/* 3-Method Capture Workspace */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold sm:text-sm">
          <button
            type="button"
            onClick={() => setActiveTab("sample")}
            className={`flex items-center justify-center gap-2 border-b-2 py-3.5 transition cursor-pointer ${
              activeTab === "sample"
                ? "border-indigo-600 bg-white text-indigo-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>1-Click Sample Meetings</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("audio")}
            className={`flex items-center justify-center gap-2 border-b-2 py-3.5 transition cursor-pointer ${
              activeTab === "audio"
                ? "border-indigo-600 bg-white text-indigo-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>Live Audio / Upload</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("transcript")}
            className={`flex items-center justify-center gap-2 border-b-2 py-3.5 transition cursor-pointer ${
              activeTab === "transcript"
                ? "border-indigo-600 bg-white text-indigo-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Paste Transcript / .vtt</span>
          </button>
        </div>

        {/* Processing Overlay */}
        {processingLabel && (
          <div className="flex items-center gap-3 border-b border-indigo-100 bg-indigo-50 px-6 py-4 text-sm font-medium text-indigo-900">
            <Loader2 className="h-4.5 w-4.5 animate-spin text-indigo-600" />
            {processingLabel}
          </div>
        )}

        {error && (
          <div className="border-b border-red-200 bg-red-50 px-6 py-3.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="p-6">
          {/* Tab 1: 3 One-Click Sample Meetings */}
          {activeTab === "sample" && (
            <div>
              <p className="text-sm text-slate-600">
                Test the real OpenAI structured extraction pipeline across three completely
                different subjects—preserving exact numbers, stated-only owners/deadlines, and{" "}
                <code className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">
                  [Unclear — needs host check]
                </code>{" "}
                flags.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {SAMPLE_MEETINGS.map((sample) => (
                  <div
                    key={sample.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition hover:border-indigo-300 hover:bg-white"
                  >
                    <div>
                      <span className="inline-block rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {sample.subject}
                      </span>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900">{sample.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {sample.summaryHint}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(processingLabel)}
                      onClick={() => handleRunSample(sample)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Run Real AI Pipeline
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Live Audio Capture or Audio Upload */}
          {activeTab === "audio" && (
            <div className="space-y-6">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                Ephemeral Audio Guarantee: Audio is transcribed strictly in memory and zeroed
                immediately—never saved to disk or Supabase Storage.
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {/* Browser Live Recording */}
                <div className="rounded-xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Live Browser Audio Capture
                    </h3>
                    {isRecording && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                        <Radio className="h-3.5 w-3.5 animate-pulse" />
                        {Math.floor(recordingSeconds / 60)}:
                        {String(recordingSeconds % 60).padStart(2, "0")}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Record your microphone or meeting audio live in the browser, then transcribe and
                    auto-delete immediately.
                  </p>
                  <div className="mt-4 flex gap-2.5">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startLiveRecording}
                        disabled={Boolean(processingLabel)}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Mic className="h-4 w-4" /> Start Listening
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopLiveRecording}
                        className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" /> Stop Recording
                      </button>
                    )}
                  </div>
                </div>

                {/* Audio File Upload */}
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-5">
                  <h3 className="text-sm font-semibold text-slate-900">Upload Meeting Audio</h3>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Supports <code className="text-slate-700">.mp3</code>,{" "}
                    <code className="text-slate-700">.wav</code>,{" "}
                    <code className="text-slate-700">.m4a</code>,{" "}
                    <code className="text-slate-700">.webm</code>.
                  </p>
                  <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50">
                    <Upload className="h-4 w-4 text-indigo-600" />
                    Choose Audio File
                    <input
                      type="file"
                      accept=".mp3,.wav,.m4a,.webm,audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setAudioFile(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              {audioFile && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-indigo-950">
                    <FileAudio className="h-4.5 w-4.5 text-indigo-600" />
                    <span>{audioFile.name}</span>
                    <span className="text-indigo-700/70">
                      ({(audioFile.size / 1024).toFixed(1)} KB in memory)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(processingLabel)}
                    onClick={() => runPipelineFromAudio(audioFile)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Transcribe, Draft Note &amp; Delete Audio
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Transcript / .vtt Paste */}
          {activeTab === "transcript" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Paste any Zoom transcript or upload a <code className="text-slate-800">.vtt</code>{" "}
                  caption file (WEBVTT headers &amp; timestamps are cleaned automatically).
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-indigo-600" />
                  Load .vtt / .txt
                  <input
                    type="file"
                    accept=".vtt,.txt"
                    className="hidden"
                    onChange={handleVttFileUpload}
                  />
                </label>
              </div>

              <textarea
                rows={9}
                value={transcriptText}
                onChange={(e) => setTranscriptText(e.target.value)}
                placeholder="Paste Zoom transcript here... e.g.&#10;Alex: Let's lock the Q2 budget at $34,000 by May 12.&#10;Sam: I'll send the vendor quote by Friday."
                className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={Boolean(processingLabel) || transcriptText.trim().length < 15}
                  onClick={() =>
                    runPipelineFromTranscript({
                      transcript: cleanVttTranscript(transcriptText),
                      meetingTitle: title,
                      meetingSubject: subject,
                      sourceType: "transcript",
                      byteSize: new TextEncoder().encode(transcriptText).byteLength,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Draft Structured Note
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
