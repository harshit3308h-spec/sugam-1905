# SUGAM 1905 — Production Architecture, Uttarkashi Pilot Plan & Stage 2 AI/OCR Roadmap

## 1. Problem Baseline & Target Users
Uttarakhand citizens across 13 rugged hill and plain districts face fragmented portals (`cmhelpline.uk.gov.in`, `eservices.uk.gov.in`, utility sites), digital-literacy barriers for elderly/non-literate callers, linguistic gaps for **Garhwali, Kumaoni, and Jaunsari** speakers, and unclear affidavit requirements.

> **Team Action Item Before Pitch Day:** Fill in your cited official baseline metrics (e.g., state census/rural connectivity figures or verified CM Helpline 1905 volumes) and attach notes/quotes from **5–15 real usability tests** (elders/students trying `#voice` on mid-range Android devices over 3G).

---

## 2. Proposed Production Architecture (ITDA / NIC Cloud — MeghRaj)

```mermaid
flowchart TB
  subgraph Citizen["Citizen Devices (Android / Web / PWA)"]
    Web["SUGAM 1905 PWA (React + Vite + Offline Shell)"]
    Voice["#voice?lang=XX (Picture + Voice + Photo + GPS)"]
    WA["Official WhatsApp 1905 Bot"]
  end

  subgraph Edge["API Gateway & Security Proxy (India Region / MeghRaj)"]
    GW["REST API Adapter (OpenAPI) + Rate Limiter + PII Redactor"]
    Auth["MeriPehchaan / JanParichay SSO & OTP"]
  end

  subgraph Core["State Government Core & Storage"]
    DB["PostgreSQL + pgvector (Encrypted at Rest, RBAC, Audit Log)"]
    OBJ["Private Object Storage (Voice Clips, Compressed Photos)"]
    CM["Existing CM Helpline 1905 & Apuni Sarkar APIs"]
    DL["DigiLocker API (Zero Raw Aadhaar Storage)"]
    CPG["CPGRAMS Central Bridge"]
  end

  subgraph AI["Stage 2 AI / DPI Services (Consent-Gated, Human-in-the-Loop)"]
    BH["Digital India BHASHINI (ASR / TTS / Bhashadaan Flywheel)"]
    OCR["Self-Hosted PaddleOCR / Tesseract.js (Bills & Slips)"]
    LLM["India-Hosted RAG & Auto-Triage Proxy"]
  end

  Web --> GW
  Voice --> GW
  WA --> GW
  GW --> Auth
  GW --> DB
  GW --> OBJ
  GW --> CM
  GW --> DL
  GW --> CPG
  GW --> BH
  GW --> OCR
  GW --> LLM
```

### DPDP Act 2023 & UIDAI Compliance Stance
- **Zero Raw Aadhaar Storage:** This portal never collects or stores 12-digit Aadhaar numbers in application tables or browser storage. Production identity verification uses **DigiLocker / Virtual ID (VID)** or an **NIC Aadhaar Data Vault (ADV)** with AES-256 tokenization.
- **Data Sovereignty:** All production databases, object storage, and AI/OCR inference proxies run on **NIC Cloud (MeghRaj)** or **India-region MeitY-empanelled cloud** (`ap-south-1` / `asia-south1`).
- **Affirmative Consent & Auditability:** Unbundled consent checkboxes (unchecked by default) across web/voice/AI processing, plus verifiable erasure and immutable officer `statusHistory` audit logs.
- **Pre-Launch Audits:** Formal **STQC Website Quality / GIGW 3.0 Certification**, **CERT-In security audit**, **DIPR approval** for official imagery/domains, and designated **Web Information Manager (WIM)**.

---

## 3. 1-District Pilot Plan — Uttarkashi (6 Blocks)
Pilot across Uttarkashi's 6 development blocks (**Bhatwari, Dunda, Chinyalisaur, Naugaon, Purola, Mori**) for 90 days before state-wide rollout:

| KPI | How Measured | 90-Day Pilot Target *(Adjust with ITDA Baseline)* |
|---|---|---|
| Avg. Grievance Filing Time (Web & Voice) | Client telemetry (anonymized) | `< 90 sec` (Web), `< 60 sec` (Voice) |
| Non-Literate Completion Rate (`#voice`) | Submitted vs started sessions | `>= 75%` first-attempt completion |
| L1 SLA Adherence (Electricity/Water: 2d) | `slaDueAt` vs `resolvedAt` | `>= 85%` resolved within SLA |
| First-Time Routing Accuracy | Officer re-assignment rate | `>= 90%` correct department on L1 |
| Citizen CSAT (1–5★ Survey) | Post-resolution survey records | `>= 4.2 / 5.0` average rating |
| Re-Open Rate | Escalated tickets (`L2+`) | `< 10%` of closed tickets |

---

## 4. Rough 13-District Monthly Hosting Estimate *(Illustrative Order-of-Magnitude)*
Assumes ~100,000 grievances/month (~30% voice clips compressed to ~300 KB + ~20% photos compressed to ~200 KB) on MeghRaj / India-region cloud. **Replace with official ITDA/NIC rate card quotes.**

| Component | Sizing Assumption | Estimated Monthly Cost (INR) |
|---|---|---|
| Static PWA + CDN | ~50–100 GB egress | ₹1,500 – ₹4,000 |
| API & Auth Services (2 replicas) | 2 vCPU / 4 GB RAM each | ₹6,000 – ₹12,000 |
| Managed PostgreSQL + pgvector | HA primary + replica, 200 GB SSD | ₹12,000 – ₹25,000 |
| Private Object Storage (Audio/Photos) | ~130 GB/month + lifecycle archival | ₹2,000 – ₹5,000 |
| SMS / WhatsApp Business Messaging | Utility notifications (~2 msgs/ticket) | ₹15,000 – ₹35,000 |
| Stage 2 AI / BHASHINI / OCR Compute | Self-hosted/API quota (post-pilot) | ₹10,000 – ₹30,000 |
| **Estimated Total** | **13-District State Scale** | **~₹46,500 – ₹1,11,000 / month** |

### Illustrative Morning Callback Staffing Math *(Separate From Hosting)*
Hosting alone does not answer phones. Using the same illustrative **30,000 voice callbacks/month** assumption (~1,000 calls/day):
- At **~3 minutes average handling time** (listen to clip, call back, log note/district) = **~20 calls/operator/hour** = **~60 calls/operator** in a 3-hour `9:00 AM – 12:00 PM` shift.
- **Peak requirement (single 3-hour morning window):** `1,000 ÷ 60 ≈ 17` concurrent operators (plus ~20% buffer for retries/leave = **~20–21 operators**, or **~10–12 operators** if extended to two callback windows: `9:00 AM – 12:00 PM` and `2:00 PM – 5:00 PM`).
- *Operational Note:* Replace handling time and salary assumptions with actual CM Helpline 1905 BPO staffing rates before procurement. Stage 2 AI transcription + triage (below) directly cuts listening time per callback.

---

## 5. Stage 2 Roadmap (Remaining Government / AI Integrations)
1. **Live Government Portal Sync:** Connect `src/services/apiAdapter.js` (currently backed by **Supabase Mumbai `ap-south-1`** PostgreSQL, Auth, RLS, private Storage, and Edge Functions `submit-complaint` / `track-complaint`) to existing `cmhelpline.uk.gov.in` / Apuni Sarkar APIs with offline PWA background sync queue.
2. **Government DPI Auth & Verification:** Replace email/password Officer Auth and local-only Citizen session with **MeriPehchaan / JanParichay SSO**, SMS OTP verification, **DigiLocker** e-Certificates (replacing the sample `public.certificates` table), and live **WhatsApp Business Cloud API** webhook.
3. **UIDAI-Safe OCR:** Scan **non-Aadhaar operational bills/slips** (UPCL Consumer ID, Jal Sansthan bill, Parivar Register, Apuni Sarkar slip, Ration Card) using `Tesseract.js` or self-hosted `PaddleOCR`; auto-redact Aadhaar digits client-side if uploaded accidentally.
4. **BHASHINI ASR / TTS & *Bhashadaan* Flywheel:** Transcribe `#voice` clips into searchable officer summaries via **Digital India BHASHINI ASR**; serve cached **BHASHINI TTS** MP3 prompts offline; add opt-in officer transcript corrections exported in **Bhashadaan-compatible** format for Garhwali, Kumaoni, and Jaunsari.
5. **AI Auto-Triage, Clustering & RAG Assistant:** Auto-suggest department/block/urgency from transcripts + photos, cluster duplicate village complaints via `pgvector` into master `"Whole Village"` tickets, and ground a 5-language RAG assistant on `services.js` checklists behind a PII-redacting proxy with human-in-the-loop confidence gates and opt-in AI consent.
   - *Prototype Milestone Implemented (`#live`):* Opt-in **Google Gemini Live 1 (`gemini-live-1`, default — 70+ languages + unified Garhwali/Kumaoni/Jaunsari → Hindi dialect glossary)** real-time WebRTC voice agent with optional **`gemini-live-duplex-1`** English full-duplex beta toggle, backed by Supabase Edge Function `live-session` minting interaction-scoped ephemeral auth tokens (`store: false`, `v1beta`, model-aware per-IP rate limits), DPDP consent gate, 3-row rolling captions, opt-in 1 FPS camera vision, and draft-only grievance tools. Note: formal India data-residency hosting/MeghRaj proxy review is still required before live government deployment; `gemini-4-live-translate` is planned for Stage 2 Officer Callback Queue (`#care`) live translation.
