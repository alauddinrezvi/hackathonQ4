import type { SampleMeetingTemplate, UpcomingZoomEvent } from "./types";

export const DEMO_HOST_EMAIL = "demo@zoomnotetaker.app";
export const DEMO_HOST_PASSWORD = "DemoHost2026!";

export const UPCOMING_ZOOM_EVENTS: UpcomingZoomEvent[] = [
  {
    id: "evt-1",
    title: "Q1 Design Systems & Accessibility Sync",
    subject: "Product & Engineering",
    timeLabel: "Today, 4:00 PM",
    duration: "30 min",
    meetingIdCode: "842-9104-3318",
    zoomLink: "https://zoom.us/j/84291043318",
    attendees: ["maya@acme.dev", "devon@acme.dev", "lin@acme.dev"],
  },
  {
    id: "evt-2",
    title: "Northstar Enterprise Renewal Check-in",
    subject: "Finance & Client",
    timeLabel: "Tomorrow, 10:30 AM",
    duration: "45 min",
    meetingIdCode: "918-4420-1905",
    zoomLink: "https://zoom.us/j/91844201905",
    attendees: ["elena@acme.dev", "marcus@northstar.io"],
  },
  {
    id: "evt-3",
    title: "Weekly APAC Logistics & Cold-Chain Standup",
    subject: "Operations",
    timeLabel: "Mon, 9:00 AM",
    duration: "25 min",
    meetingIdCode: "773-0192-8411",
    zoomLink: "https://zoom.us/j/77301928411",
    attendees: ["kenji@acme.dev", "siti@acme.dev"],
  },
];

export const SAMPLE_MEETINGS: SampleMeetingTemplate[] = [
  {
    id: "sample-sprint",
    title: "Product Sprint 25 Planning & Latency Review",
    subject: "Product & Engineering",
    meetingIdCode: "842-9104-3318",
    zoomLink: "https://zoom.us/j/84291043318",
    summaryHint: "Checkout p95 target (95ms), 16 story points, canary rollout, 1 muffled Redis TTL.",
    transcript: `Maya (PM): Thanks for joining Sprint 25 planning. Before we pull tickets, let's lock our checkout latency bar for the Feb 2 release.
Devon (Backend): We brought checkout p95 latency down from 210ms to 124ms in staging. To hit 95ms flat, we need PgBouncer pooling and batching the tax lookup.
Maya: Decision locked: checkout p95 must be at or below 95ms before Feb 2. How much capacity do we have this sprint?
Devon: 16 story points across three engineers. I recommend we move the loyalty points banner to Sprint 26 so we don't slip.
Maya: Agreed—all 16 story points stay on latency and the Stripe webhook retry bug, which impacted 0.8% of renewals last week. Devon, can you publish the staging benchmark report by Jan 24?
Devon: Yes, I will own the staging benchmark report by Jan 24.
Priya (Infra): For idempotency keys on retries, we should set Redis TTL to [muffled audio — sounded like 45 or 90] seconds so duplicate taps don't double-bill. Also we'll launch at 15% canary traffic for 48 hours before going to 100%.
Maya: Perfect. We also need someone to update the on-call dashboard alerts, and we still need to verify whether Legal requires a notice for the updated retry wording.`,
  },
  {
    id: "sample-budget",
    title: "Helios Health Q1 Retainer & Budget Call",
    subject: "Finance & Client",
    meetingIdCode: "918-4420-1905",
    zoomLink: "https://zoom.us/j/91844201905",
    summaryHint: "$62,000 retainer, 10% annual prepay discount by Dec 29, $4,500 travel cap, 1 crosstalk fee.",
    transcript: `Elena (Account Lead): Good afternoon Jordan. Let's finalize the Q1 budget numbers for Helios Health before procurement closes.
Jordan (Helios CFO): We reviewed the $62,000 quarterly retainer for two senior engineers and weekly architecture reviews. Is the 10% annual prepay discount still on the table?
Elena: Yes—if Helios signs and funds the annual agreement by Dec 29, the 10% discount brings the annual total to $223,200 instead of $248,000.
Jordan: Approved on our side. Let's also keep onsite travel pass-through capped at $4,500 per quarter with written pre-approval.
Elena: Locked in. I'll deliver the clean redline SOW and our SOC 2 Type II bridge letter by Dec 23.
Jordan: Thanks. Quick question on the HIPAA audit add-on for Q2—was that quoted at [crosstalk — $18,000 or $22,000]? Let's double check that number offline.
Elena: Will do. One open item: can Helios Legal sign off on Net-30 payment terms, or are you locked to Net-45? Also someone should circulate the SSO onboarding checklist to your IT team.`,
  },
  {
    id: "sample-ops",
    title: "Rotterdam Hub Cold-Chain Operations Handoff",
    subject: "Operations",
    meetingIdCode: "773-0192-8411",
    zoomLink: "https://zoom.us/j/77301928411",
    summaryHint: "410 SKUs, 32 pallets in Bay C2/C3, 05:30 CET shift start, 1 noisy vendor phone line.",
    transcript: `Henrik (Night Lead): Morning Nadia, quick Rotterdam hub handoff. Inbound manifest had 410 SKUs; 378 are shelved and 32 temperature-sensitive pallets are staged at Gate 6.
Nadia (Day Lead): Thanks Henrik. Are all three cold-chain bays online?
Henrik: Bay C1 has a door-seal replacement scheduled at 14:00 CET today, so only 2 bays—C2 and C3—are active. Decision for today: route all 32 staged pallets exclusively into Bay C2 and Bay C3 until C1 passes its 2°C hold test.
Nadia: Got it. I'll assign the forklift crew to clear Gate 6 into C2 and C3 right away. What about the Monday shift clock?
Henrik: Confirmed—starting Monday, morning shift handoff moves to 05:30 CET to match the Maersk linehaul cutoff. I'll post the revised shift schedule by 17:00 CET today.
Nadia: Great. Who is the emergency HVAC contractor for Bay C1?
Henrik: Ask for [background forklift alarm — name and extension unintelligible] at NordCool. Also we still don't know if customs cleared the extra dry-ice shipment for Sunday.`,
  },
];
