import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SharedNoteClient } from "@/components/SharedNoteClient";
import type { SharedMeetingPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SharedMeetingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("get_shared_meeting", {
    p_token: token,
  });

  if (error || !data) {
    notFound();
  }

  return <SharedNoteClient payload={data as SharedMeetingPayload} />;
}
