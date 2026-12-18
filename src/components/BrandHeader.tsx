"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, LogOut, Plus, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface BrandHeaderProps {
  userEmail?: string | null;
  showNewMeeting?: boolean;
}

export function BrandHeader({ userEmail, showNewMeeting = true }: BrandHeaderProps) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href={userEmail ? "/dashboard" : "/"} className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm transition group-hover:bg-indigo-700">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">
              Zoom Note Taker
            </span>
            <span className="hidden text-[11px] font-medium text-emerald-700 sm:inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> Ephemeral Audio · Honest Notes
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {userEmail ? (
            <>
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 md:inline-block">
                {userEmail}
              </span>
              {showNewMeeting && (
                <Link
                  href="/meetings/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  New Meeting
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
