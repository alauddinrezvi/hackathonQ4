import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandHeader } from "@/components/BrandHeader";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: meetings } = await supabase
    .from("meetings")
    .select(
      `
      id,
      user_id,
      title,
      subject,
      zoom_link,
      meeting_id_code,
      source_type,
      status,
      bot_state,
      created_at,
      meeting_notes (
        share_status,
        audio_deleted_at,
        purpose_summary
      ),
      action_items (
        id,
        completed
      )
    `
    )
    .order("created_at", { ascending: false });

  const normalized = (meetings || []).map((m) => {
    const noteObj = Array.isArray(m.meeting_notes) ? m.meeting_notes[0] : m.meeting_notes;
    const items = Array.isArray(m.action_items) ? m.action_items : [];
    return {
      id: m.id,
      title: m.title,
      subject: m.subject,
      meeting_id_code: m.meeting_id_code,
      source_type: m.source_type,
      created_at: m.created_at,
      share_status: (noteObj?.share_status as "draft" | "shared") || "draft",
      audio_deleted_at: noteObj?.audio_deleted_at || m.created_at,
      purpose_summary: noteObj?.purpose_summary || "",
      action_total: items.length,
      action_done: items.filter((a: { completed: boolean }) => a.completed).length,
    };
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BrandHeader userEmail={user.email} />
      <DashboardClient initialMeetings={normalized} />
    </div>
  );
}
