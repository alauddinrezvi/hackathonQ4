# Zoom Note Taker

A clean, general-purpose AI meeting note taker for **any Zoom meeting and any subject**. Built with Next.js 15 (App Router), Tailwind CSS, Supabase (Auth + PostgreSQL RLS), and OpenAI (`gpt-4o-mini` + `gpt-4o-mini-transcribe` / `whisper-1`).

## The Problem It Solves
Zoom meetings rarely leave a shared record; typing splits attention; recordings go unwatched; and generic AI summaries drop exact decisions, numbers, owners, and deadlines.

## Core Capabilities
1. **Visible Participant & Host Control**
   - Join via Zoom link, Meeting ID, or upcoming calendar events.
   - Live Bot Presence Bar: `Joining → Joined as Visible Participant ("Note Taker") → Listening (No Interruptions) → Ended`.
   - One-click **Remove Note Taker** stops listening immediately, wipes temporary audio, and drafts notes from whatever was captured so far.
   - Non-blocking **Simulate Failed Join** / locked-room handling (`"Could not join — your meeting continues uninterrupted"`).
2. **Real AI Capture & Ephemeral Audio**
   - Live browser audio recording or audio file upload (`.mp3`, `.wav`, `.m4a`, `.webm`) transcribed via OpenAI (`gpt-4o-mini-transcribe` with fallback to `whisper-1`).
   - Raw transcript / `.vtt` caption paste & upload.
   - 3 One-Click Sample Meetings across different domains (Product Sprint Review, Client Budget Call, Operations Handoff) that run through the real OpenAI pipeline.
   - **Zero Permanent Audio Storage**: Audio is processed strictly in memory (`Buffer`), zeroed immediately (`buffer.fill(0)`) in a `finally` block, never saved to disk or Supabase Storage, and every note displays a verified `Audio deleted at <time> — kept only long enough to draft the note` badge.
3. **Strict, Honest Extraction (Zero Hallucinations)**
   - Structured JSON schema output via OpenAI `gpt-4o-mini`.
   - Preserves exact numbers, currencies, percentages, names, and dates verbatim.
   - Populates `Owner` and `Deadline` **only when explicitly stated** (otherwise shows `Unassigned` / `No deadline stated`).
   - Flags ambiguous, muffled, or crosstalk moments with `[Unclear — needs host check]`.
   - Full transcript is collapsed/hidden by default behind a toggle.
4. **Host Review, Sharing & Export**
   - Inline editing for every section and action item with `Draft ↔ Shared` toggle.
   - Invited attendee list + public read-only share links (`/share/[token]`) powered by a `SECURITY DEFINER` RPC over strict RLS tables.
   - One-click Copy Markdown, Download `.md`, and Print / Save as PDF.

## Architecture & Privacy Model
- **Frontend & API**: Next.js 15 App Router (`/api/transcribe`, `/api/generate-note`).
- **Database & RLS**: Supabase PostgreSQL with Row Level Security enabled on all 5 tables:
  - `public.meetings`
  - `public.meeting_notes`
  - `public.action_items`
  - `public.meeting_shares`
  - `public.audio_deletion_logs`
- **Public Share Access**: `public.get_shared_meeting(p_token text)` returns read-only JSON only for active share tokens without exposing host tables to `anon`.

## Local Setup
1. Copy `.env.example` to `.env.local` and fill in your Supabase URL, Anon Key, and `OPENAI_API_KEY`.
2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000) and click **Try Demo Host** (`demo@zoomnotetaker.app` / `DemoHost2026!`).
