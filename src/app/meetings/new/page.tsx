import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandHeader } from "@/components/BrandHeader";
import { ActiveMeetingClient } from "@/components/ActiveMeetingClient";

export const dynamic = "force-dynamic";

export default async function NewMeetingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const sp = await searchParams;
  const initialTitle = typeof sp.title === "string" ? sp.title : "";
  const initialSubject = typeof sp.subject === "string" ? sp.subject : "General";
  const initialZoom = typeof sp.zoom === "string" ? sp.zoom : "";
  const initialCode = typeof sp.code === "string" ? sp.code : "";
  const simulateFail = sp.simulateFail === "1";

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BrandHeader userEmail={user.email} showNewMeeting={false} />
      <ActiveMeetingClient
        userId={user.id}
        initialTitle={initialTitle}
        initialSubject={initialSubject}
        initialZoom={initialZoom}
        initialCode={initialCode}
        initialSimulateFail={simulateFail}
      />
    </div>
  );
}
