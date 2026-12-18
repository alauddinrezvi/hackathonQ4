"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DEMO_HOST_EMAIL, DEMO_HOST_PASSWORD } from "@/lib/samples";

export function LandingClient({ isSignedIn }: { isSignedIn: boolean }) {
  const router = useRouter();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoSignIn() {
    setError(null);
    setLoadingDemo(true);
    try {
      if (isSignedIn) {
        router.push("/dashboard");
        return;
      }
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: DEMO_HOST_EMAIL,
        password: DEMO_HOST_PASSWORD,
      });
      if (authError) throw authError;
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in as Demo Host.");
      setLoadingDemo(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">
              Zoom Note Taker
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-slate-900">
              How it works
            </a>
            <a href="#privacy" className="transition hover:text-slate-900">
              Privacy &amp; Accuracy
            </a>
            <Link href="/share/demo-sprint-q4" className="transition hover:text-indigo-600">
              Sample Shared Note
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href={isSignedIn ? "/dashboard" : "/login"}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {isSignedIn ? "Dashboard" : "Sign In"}
            </Link>
            <button
              type="button"
              onClick={handleDemoSignIn}
              disabled={loadingDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {loadingDemo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Try Demo Host
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-medium text-indigo-700">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" /> Visible Participant
            </span>
            <span className="text-indigo-300">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Ephemeral Audio Auto-Deleted
            </span>
            <span className="text-indigo-300">·</span>
            <span>Zero Hallucinations</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Zoom notes that keep every decision, number, and owner.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Typing splits attention, recordings go unwatched, and generic summaries drop exact
            figures. Zoom Note Taker joins visibly, deletes audio the instant your note is drafted,
            and never guesses unstated owners or deadlines.
          </p>

          {error && (
            <div className="mx-auto mt-4 max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleDemoSignIn}
              disabled={loadingDemo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              {loadingDemo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Try Demo Host (1-Click)
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 sm:w-auto"
            >
              Sign In / Create Account
            </Link>
          </div>
        </div>

        {/* Visual Product Preview Card */}
        <section id="how-it-works" className="mx-auto mt-14 max-w-4xl">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_24px_rgba(15,23,42,0.06)]">
            {/* Live Bot Presence Bar preview */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-indigo-600 ring-4 ring-indigo-100" />
                <span className="font-semibold text-slate-900">
                  Joined as Visible Participant (&ldquo;Note Taker&rdquo;)
                </span>
                <span className="hidden text-slate-400 sm:inline">→</span>
                <span className="hidden items-center gap-1 text-indigo-700 sm:inline-flex">
                  <Radio className="h-3.5 w-3.5" /> Listening (No Interruptions)
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                Remove Note Taker
              </span>
            </div>

            {/* Verified Audio Deletion Pill */}
            <div className="border-b border-emerald-100 bg-emerald-50/70 px-5 py-2.5 text-xs font-medium text-emerald-800 flex items-center justify-between flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Audio deleted at 2:14 PM — kept only long enough to draft the note
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                Zero Stored Audio
              </span>
            </div>

            {/* Structured Note Preview */}
            <div className="grid gap-6 p-6 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Decisions (Exact Numbers &amp; Dates)
                </p>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      Target checkout p95 latency of <strong>95ms</strong> (down from{" "}
                      <strong>180ms</strong>) verified before the <strong>Jan 15</strong> release.
                    </span>
                  </li>
                  <li className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      Allocate <strong>14 story points</strong> in Sprint 24 strictly to latency &amp;
                      iOS payment sheet fix.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Action Items (Stated Owners &amp; Deadlines Only)
                  </p>
                  <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200/80 text-xs">
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="font-medium text-slate-800">Run staging load test</span>
                      <span className="text-slate-600">Devon · Jan 8</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="font-medium text-slate-800">Confirm Apple Pay copy with Legal</span>
                      <span className="italic text-slate-400">Unassigned · No deadline stated</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    [Unclear — needs host check]
                  </div>
                  <p className="mt-1 text-amber-900/90">
                    Audio briefly cut out when Priya mentioned Redis TTL (sounded like 30 or 60
                    seconds).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Trust & Accuracy Pillars */}
        <section id="privacy" className="mt-16 grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Eye className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Visible &amp; Removable Anytime
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Joins transparently as a visible participant (&ldquo;Note Taker&rdquo;). One click
              removes it immediately, wipes temporary audio, and drafts notes from what was captured
              so far.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Ephemeral Audio Auto-Deleted
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Audio is processed strictly in memory and zeroed immediately after drafting—never
              stored on disk or in cloud buckets. Every note carries a verified deletion timestamp.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Strict, Honest Extraction
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Exact numbers, names, and dates are preserved verbatim. Unstated owners stay
              Unassigned, unstated deadlines stay blank, and muffled moments are flagged for host
              review.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        Zoom Note Taker · Row-Level Security enforced · Zero permanent audio storage
      </footer>
    </div>
  );
}
