import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandHeader } from "@/components/BrandHeader";
import { NoteWorkspaceClient } from "@/components/NoteWorkspaceClient";
import type { ActionItem, Meeting, MeetingNote, MeetingShare } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MeetingWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: meeting }, { data: note }, { data: actionItems }, { data: share }] =
    await Promise.all([
      supabase.from("meetings").select("*").eq("id", id).single(),
      supabase.from("meeting_notes").select("*").eq("meeting_id", id).single(),
      supabase
        .from("action_items")
        .select("*")
        .eq("meeting_id", id)
        .order("position", { ascending: true }),
      supabase.from("meeting_shares").select("*").eq("meeting_id", id).maybeSingle(),
    ]);

  if (!meeting || !note) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BrandHeader userEmail={user.email} />
      <NoteWorkspaceClient
        userId={user.id}
        initialMeeting={meeting as Meeting}
        initialNote={note as MeetingNote}
        initialActionItems={(actionItems || []) as ActionItem[]}
        initialShare={(share as MeetingShare) || null}
      />
    </div>
  );
}
