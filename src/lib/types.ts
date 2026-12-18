export type BotState = "idle" | "joining" | "joined" | "listening" | "ended" | "failed";
export type ShareStatus = "draft" | "shared";
export type SourceType = "live_audio" | "audio_upload" | "transcript" | "sample";

export interface Meeting {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  zoom_link: string | null;
  meeting_id_code: string | null;
  source_type: string;
  status: string;
  bot_state: string;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingNote {
  id: string;
  meeting_id: string;
  user_id: string;
  purpose_summary: string;
  main_points: string[];
  decisions: string[];
  open_questions: string[];
  unclear_moments: string[];
  transcript: string;
  share_status: ShareStatus;
  audio_deleted_at: string;
  audio_retention_note: string;
  created_at: string;
  updated_at: string;
}

export interface ActionItem {
  id: string;
  meeting_id: string;
  user_id: string;
  task: string;
  owner: string | null;
  deadline: string | null;
  completed: boolean;
  position: number;
  created_at?: string;
  updated_at?: string;
}

export interface MeetingShare {
  id?: string;
  meeting_id?: string;
  user_id?: string;
  token: string;
  invited_emails: string[];
  allow_public_link: boolean;
  created_at?: string;
}

export interface AudioDeletionLog {
  id?: string;
  meeting_id?: string;
  user_id?: string;
  source_kind: string;
  byte_size: number;
  deleted_at: string;
  verification_note: string;
}

export interface StructuredNoteOutput {
  purpose_summary: string;
  main_points: string[];
  decisions: string[];
  open_questions: string[];
  action_items: {
    task: string;
    owner: string | null;
    deadline: string | null;
  }[];
  unclear_moments: string[];
}

export interface UpcomingZoomEvent {
  id: string;
  title: string;
  subject: string;
  timeLabel: string;
  duration: string;
  meetingIdCode: string;
  zoomLink: string;
  attendees: string[];
}

export interface SampleMeetingTemplate {
  id: string;
  title: string;
  subject: string;
  meetingIdCode: string;
  zoomLink: string;
  summaryHint: string;
  transcript: string;
}

export interface SharedMeetingPayload {
  meeting: Meeting;
  note: MeetingNote;
  action_items: ActionItem[];
  audio_deletion_log: AudioDeletionLog | null;
  share: MeetingShare;
}
