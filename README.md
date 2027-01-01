# SUGAM 1905 (सुगम 1905) — Uttarakhand CM Helpline 1905, Apuni Sarkar & Voice Complaint Portal

A **GIGW 3.0 aligned, WCAG 2.1 AA–oriented citizen portal prototype** unifying Uttarakhand's **CM Helpline 1905** (`cmhelpline.uk.gov.in`) and **Apuni Sarkar** (`eservices.uk.gov.in`) with a zero-typing, picture-and-voice complaint flow for rural and non-literate citizens. Built for the **PRAYAS 2026 ITDA Hackathon**.

> **Prototype & Certification Notice:** This repository connects to **Supabase (Mumbai `ap-south-1`)** for live PostgreSQL persistence, Auth, RLS, private Storage, and Edge Function tracking — with automatic `localStorage` + `IndexedDB` fallback offline. Formal **STQC Website Quality Certification**, **CERT-In security audit**, and **DPDP Act 2023 legal review** are required before live government deployment.

## Backend Setup (Supabase — Mumbai `ap-south-1`)
1. Copy `.env.example` to `.env.local` (never commit `.env.local`) and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key `sb_publishable_...` only — never a `service_role` key).
2. Schema, hardening migration & bucket SQL live in [20270101000000_init_sugam_1905.sql](./supabase/migrations/20270101000000_init_sugam_1905.sql) and [20270101010000_harden_sugam_1905.sql](./supabase/migrations/20270101010000_harden_sugam_1905.sql). Anonymous writes go through the rate-limited, magic-byte-validated Edge Functions [submit-complaint/index.ts](./supabase/functions/submit-complaint/index.ts) and [track-complaint/index.ts](./supabase/functions/track-complaint/index.ts) (sharing [_shared/security.ts](./supabase/functions/_shared/security.ts)).
3. **Create an Officer account:** In Supabase Dashboard → **Authentication → Users → Add user**, create an email + password user, then run in **SQL Editor** (replacing `<USER_UUID>`):
   ```sql
   insert into public.officer_profiles (user_id, display_name, officer_code, department_scope, district_scope, role)
   values ('<USER_UUID>', 'SDM Uttarkashi', 'UK-OFF-1905', 'all', 'all', 'nodal');
   ```
4. **GitHub Pages CI:** Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **GitHub repo → Settings → Secrets and variables → Actions → Variables**.
5. **Hackathon Day Tip:** Supabase Free projects pause after 7 days of inactivity — click **Resume** in the Supabase Dashboard the day before your pitch.

**Team:** Harshit Raj, Vaishnavi Bahuguna, Ashish Rana  
**Institution:** Govt. Institute of Technology, Uttarkashi

## Key Features
- **GIGW 3.0 Accessibility Bar:** Skip-to-main-content (`tabIndex={-1}`), High Contrast black/yellow mode (preserving QR quiet zones), font scaling (`A-` / `A` / `A+`), `prefers-reduced-motion`, `<html lang>` sync, and reusable WAI-ARIA modal focus trap (`useDialogA11y`).
- **5-Language Support:** English, हिन्दी (Hindi), गढ़वाली (Garhwali), कुमाऊँनी (Kumaoni), and जौनसारी (Jaunsari) — with **76–82% custom dialect translations** across the standalone `#voice` & `#care` flows and **22–25% core dialect overrides** in shared UI `TRANSLATIONS` (flagged for native-speaker review).
- **Zero-Typing Voice Complaint Mode (`#voice?lang=XX`):**
  - Bare `#voice` defaults to Hindi (`hi`); shareable links preserve language (`#voice?lang=gar`, etc.) via **scannable QR codes** (`qrcode`) and WhatsApp share sheets.
  - Tactile 0–9 dial pad, 9 custom department illustrations, **Tap Start/Stop** (default, safe against first-click mic permission cancel) + **Hold to Speak** modes, 60s timer, live waveform, browser TTS read-aloud (`voiceschanged`-safe), compressed site photos (`1024px`, JPEG `0.78`), optional GPS pin, 3-icon urgency picker, explicit unchecked DPDP consent with read-aloud, and shared-phone number clearing on submit.
- **Live AI Citizen Agent (`#live` — Gemini Live Duplex 1 Beta):**
  - Full-duplex real-time voice assistance (natural barge-in & overlapping **3-row Rolling Captions**) powered by **`gemini-live-duplex-1`** (optimized for English) with an optional **`gemini-live-1`** selector (70+ languages including Hindi).
  - Streams directly over **WebRTC** (`@google/genai` `InteractionWebRTCTransport`, lazy-loaded only on `#live`) using short-lived, interaction-scoped ephemeral tokens (`auth_tokens/...`) minted by the rate-limited Supabase Edge Function [live-session/index.ts](./supabase/functions/live-session/index.ts) (`store: false`, `v1beta`). Requires explicit unchecked DPDP consent per session (*not always-on*), keeps 1 FPS camera vision strictly opt-in (stops/removes tracks on off), and exposes safe client tools (`search_portals`, `get_service_checklist`, privacy-gated `track_complaint`, draft-only `prepare_grievance_draft`).
  - **Server-side secret setup:** Set `GEMINI_API_KEY` as a Supabase Edge Function secret (never in `VITE_*` or frontend code) and deploy `live-session`. Free tier allows 1 concurrent active session / 5 RPD on `gemini-live-duplex-1`.
- **3-Step Grievance Filing & Privacy-Gated Tracker:**
  - District → Block/Tehsil cascading dropdown (13 districts, complete 6 Uttarkashi blocks), optional 6-digit PIN code, valid Indian mobile check (`6–9`), real validated image compression & IndexedDB storage (<= 5 MB; PDF metadata validation), `sessionStorage` draft persistence, explicit unchecked DPDP consent, CSPRNG ticket IDs, SLA due dates, escalation levels (`L1–L4`), and localized `statusHistory`.
  - Tracker shows **only sample demo chips** publicly, masks phone numbers (`+91 ••••• •3210`), and requires **Ticket ID + last 4 digits of mobile** for non-demo tickets. Includes spoken status readout and **Not Satisfied? Re-open & Escalate** flow (also prompted on 1–2★ survey ratings).
- **Gated Officer Queue & Analytics Dashboard (`#care`):**
  - Authenticated via **real Supabase Auth JWT + PostgreSQL RLS** (department & district scoping enforced server-side in both `public.complaints` and `storage.objects`; local offline fallback uses demo passcode `1905-DEMO`). Officer-loaded citizen PII stays strictly in memory and is purged on sign-out.
  - Department & District scoping, Urgency/District filters, SLA overdue badges, pagination, inline delete confirmation (deletes DB row before Storage media), formula-injection-safe **CSV Export** (UTF-8 BOM), and a 3-tab **Voice Queue / Web Grievances / Analytics & Citizen Ratings** dashboard.
- **15 Essential Portals (`#portals`):** Live search, Arrow-key pillar tabs, upfront document checklists, **No Affidavit Required** notices, and direct official links (RTS points to `https://urtsc.org/`).
- **Printable QR e-Certificate (`#cert?id=...`):** Sample Apuni Sarkar verification (`UK-CERT-2026-7741`, `UK-CERT-2026-8820`), scannable verification QR code, localized A4 `@media print` / Save-as-PDF layout with prototype watermark, and localized `.txt` summary download.
- **Live Official WhatsApp 1905 QR:** Scannable vector QR generated via `qrcode` connecting to Uttarakhand's official CM Helpline 1905 WhatsApp line (`+91 73022 54182`) with clear hackathon demo disclaimer and proposed 5-language upgrade notice.
- **Offline PWA App Shell & Security Hygiene:** Zero-dependency `manifest.webmanifest` + service worker (`public/sw.js`) + offline status banner, strict production CSP (`script-src 'self'`), `ErrorBoundary`, lazy-loaded route chunks, DPDP Privacy Policy with **2-step Clear My Local Data** erasure, zero raw Aadhaar collection, ESLint, and Vitest unit/component tests.

## Quick Start & Quality Checks
```bash
npm ci
npm run dev       # Start local Vite dev server
npm run lint      # ESLint (0 warnings allowed)
npm run test:ci   # Vitest + React Testing Library suite
npm run build     # Production build with strict CSP
npm run preview   # Preview built ./dist locally
```

## 2-Minute Judge Demo Script
1. **Accessibility & Multilingual:** Toggle **High Contrast**, `A+`, and switch language to **गढ़वाली (Garhwali)**.
2. **Zero-Literacy Voice Flow (`#voice?lang=gar`):** Enter a mobile (`9876543210`), pick **Water** picture (tap speaker icon to hear it), record a voice clip using **Tap to Speak**, attach a photo + GPS + **Urgent**, check the DPDP consent box, and send.
3. **Privacy-Gated Tracker:** Switch to **Track Application** — confirm the new ticket is *not* exposed as a public chip, search its ID without last-4 digits to show the **Privacy Verification Gate**, then unlock with the last 4 digits.
4. **Officer Queue & Analytics (`#care`):** Show the **Officer Sign-In Required** gate, sign in with your provisioned Supabase Officer account (or `1905-DEMO` in offline/local mode), listen to the recorded voice clip, filter/export CSV, and open the **Analytics & Citizen Ratings** tab.
5. **Certificate & WhatsApp QR:** Open `UK-CERT-2026-7741` → **Print / Save as PDF** (scannable `#cert?id=...` QR); scan the Hero **WhatsApp 1905 QR** on a phone camera (stop at the official menu — do not file fake tickets!).

## Official Branding & Legal Disclaimers
- The circular header emblem (`src/components/common/UttarakhandEmblem.jsx`) is a **custom Himalayan crest SVG**, *not* the protected State Emblem of India under the **Emblems and Names Act, 1950**.
- Official Chief Minister imagery (`src/assets/cm-dhami.jpg`), Government Order illustrations (`translations.js`, labeled `Sample / Illustrative`), and `.uk.gov.in` domains require formal **Department / DIPR approval** prior to live production hosting.
- **Live Demo URL:** `https://harshit3308h-spec.github.io/sugam-1905/` (configured via `.github/workflows/deploy.yml`).

## Project Structure
- `src/data/` — `services.js`, `complaints.js`, `certificates.js`, `uttarakhandLocations.js`, `voiceDepartments.js`, `translations.js`, `voiceTranslations.js`.
- `src/context/AppContext.jsx` — Shared state, hash routing (`#home`, `#portals`, `#voice?lang=XX`, `#care`, `#cert?id=...`), `localStorage`/`sessionStorage`, SLA/history updates, reopen & erase actions.
- `src/hooks/useDialogA11y.js` — Reusable modal focus trap, `Escape`, focus restore, and scroll lock hook.
- `src/utils/` — `shareLink.js` (routing, CSPRNG ticket IDs, phone masking, CSV escape), `speech.js` (`voiceschanged`-safe TTS), `voiceStorage.js` (IndexedDB audio/photo + clear), `imageCompress.js`, `demoAudio.js`.
- `src/components/common/` — `UttarakhandEmblem`, `WhatsAppQR`, `ErrorBoundary`, `OfflineBanner`.
- `src/components/layout/` — `AccessibilityBar`, `Header`, `Footer`.
- `src/components/hero/` — `Hero` banner, live search, quick actions, CM card, WhatsApp QR card.
- `src/components/services/` — `ServicesSection` (15 portals).
- `src/components/grievance/` — `GrievanceSection`, `RegisterComplaintForm`, `TrackComplaintPanel`.
- `src/components/voice/` — `VoiceComplaintPage`, `PhoneStep`, `DepartmentStep`, `VoiceRecordStep`, `VoiceMicStage`, `VoiceExtrasPanel`, `VoiceMicFallback`, `VoiceConfirmation`, `VoiceAudioPlayer`, `VoicePhotoViewer`.
- `src/components/care/` — `VoiceQueuePage`, `AnalyticsDashboard`.
- `src/components/modals/` — `ModalContainer` + 8 modal views.
- `src/test/` — Vitest setup, routing/CSV/SLA tests, translation parity test, and DPDP/privacy/RBAC component tests.
- `public/` — `manifest.webmanifest`, `sw.js`, `icon.svg`.
- `docs/ARCHITECTURE_AND_PILOT.md` — Production NIC Cloud (MeghRaj) architecture, DPDP/UIDAI compliance, Uttarkashi pilot KPIs, rough 13-district cost estimate, and Stage 2 AI/OCR/BHASHINI roadmap.
- `docs/AUDIT.md` — Archived historical audit (2026-11-22 initial 20-file version).
