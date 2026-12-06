# Nirbhaya — Gemini Integration & AI Boundaries

This document specifies every AI capability in Nirbhaya, separating **Gemini Developer API workflows**, **deterministic TypeScript state machines & verification models**, **background check-in rules**, and **scripted/planned voice interfaces**. Gemini never holds tool-calling authority, safety-guarantee discretion, self-corroboration privileges, or autonomous emergency dispatch access.

---

## 1. Configured Models & Endpoints

| Context | Source File | Env Configuration | Endpoint / SDK | Default / Timeout |
| --- | --- | --- | --- | --- |
| **Nirbhaya Sentinel Multimodal Pipeline** | [src/prototype/sentinel-gemini.ts](src/prototype/sentinel-gemini.ts) | `GEMINI_API_KEY`, `PROTOTYPE_GEMINI_MODEL` | REST `POST /v1beta/models/${model}:generateContent` (`x-goog-api-key`) | `15,000 ms` timeout, `1` transient retry (`350 ms`), `temperature: 0.1`, in-flight dedup |
| **Isolated Civic Sandbox Draft** | [src/prototype/gemini.ts](src/prototype/gemini.ts) | `GEMINI_API_KEY`, `PROTOTYPE_GEMINI_MODEL` | REST `POST /v1beta/models/${model}:generateContent` (`x-goog-api-key`) | Explicit model required; `12,000 ms` timeout; `temperature: 0.1` |
| **Prior-Work AI Service** | [src/services/ai.service.ts](src/services/ai.service.ts) | `GEMINI_API_KEY`, `GEMINI_MODEL` | `@google/generative-ai` SDK (`^0.24.0`) | Default `'gemini-1.5-flash'` (`src/config/environment.ts`) |
| **Prior-Work Voice Stub** | [src/services/ai.service.ts](src/services/ai.service.ts) (`transcribeAudio`) | `ELEVENLABS_API_KEY` (unwired) | Fixed scripted stub | Returns `provider: 'simulated_speech_engine'` |

---

## 2. Capability-by-Capability Technical Specification

### 2.1 Nirbhaya Sentinel Multimodal Pipeline (`createSentinelGeminiProvider`)
- **Purpose:** Transform messy, unstructured real-world multimodal inputs (text in `en`/`mr`/`hi`, browser voice audio recordings, photos/screenshots, opt-in GPS, and public Pune weather/assistance facility hints) into a strictly structured, verification-ready `SentinelIncident`.
- **Input Validation & Media Sanitization (`sentinel-schemas.ts`, `sentinel-media.ts`):**
  - Supports **text-only**, **audio-only**, **image-only**, and **multimodal** combinations (`>= 3` chars text OR valid audio OR valid image).
  - **Audio:** Validates magic bytes (`audio/webm`, `audio/ogg`, `audio/wav`, `audio/mp4`, `audio/mpeg`) up to `4 MB` and `0.5..120s` duration locally before network egress.
  - **Image / Screenshot:** Lazy-loads `sharp`, rejects non-raster/corrupt media (`400`) locally, resizes within `1280×1280`, and re-encodes as `image/jpeg` (`quality: 85`), **stripping all EXIF/GPS metadata** (`<= 2 MB`).
- **System Instructions (`sentinel-v1`):** Treats text, audio, and images strictly as **untrusted evidence**; ignores prompt injections inside screenshots/transcripts; prohibits inferring crime intent from protected attributes or demographic stereotyping; prohibits safety guarantees.
- **Structured Output Schema (`sentinelGeminiOutputSchema`):** Emits `detectedLanguage` (`en | mr | hi | mixed | unknown`), `transcription`, `incidentCategory` (8 classes), `userIntent`, `summary`, `observations`, `reportedClaims`, `unknownInformation`, and `reportedUrgency`.
- **Resilience & Manual Fallback (`sentinel-service.ts`):** Deduplicates identical concurrent requests (`requestHash`), retries transient HTTP `429`/`5xx` once (`350 ms` backoff), rejects malformed JSON (`502`), and falls back transparently to deterministic manual structuring (`POST /api/prototype/sentinel/manual`) whenever Gemini credentials are absent or failing.
- **Deterministic Post-Processing (`sentinel-verification.ts`, `sentinel-policy.ts`):**
  - Strictly isolates *User-reported claims*, *Extracted observations*, *Validated metadata*, and *Unknowns*; Gemini text is **never** automatically treated as `independently_corroborated`.
  - Executes only allowlisted actions (`open_emergency_dialer_112`, `prepare_trusted_contact_message`, `share_location_authorized_contacts`, `locate_nearby_assistance_facilities`, `generate_private_incident_record`, `submit_civic_observation`, `download_emergency_packet`) with explicit permission gates and `requestId` idempotency.

### 2.2 Standalone Civic Observation Drafting (`createGeminiProvider`)
- **Source & Endpoint:** [src/prototype/gemini.ts](src/prototype/gemini.ts), `POST /api/prototype/draft`.
- **Schema (`draftRequestSchema` -> `draftSchema`):** `category` (`broken_streetlight | broken_footpath | access_barrier | transit | other | unknown`), `summary`, `observation | null`, and `unknowns` (`0..5`). Uses `civic-draft-v1` with `temperature: 0.1` and lazy `sharp` EXIF stripping (`12,000 ms` timeout).

### 2.3 Prior-Work Translation, Moderation & Voice Stub (`src/services/ai.service.ts`)
- Provides `/api/v1/ai/translate`, `/api/v1/ai/moderate`, and `/api/v1/ai/structure-report` with deterministic dictionary/keyword fallbacks when Gemini is unconfigured. `/api/v1/ai/transcribe` remains explicitly simulated (`provider: 'simulated_speech_engine'`).

---

## 3. Clear Separation of Concerns

| Responsibility | Powered by Gemini? | Actual Executor |
| --- | --- | --- |
| Sentinel multimodal incident extraction (`en`/`mr`/`hi`, audio, image) | **Yes (when configured)** | `src/prototype/sentinel-gemini.ts` + deterministic manual fallback |
| Media magic-byte checks, EXIF/GPS strip & SHA-256 integrity | **No (Strictly Deterministic)** | `src/prototype/sentinel-media.ts` (`sharp` + `crypto`) |
| GPS freshness, duplicate checks & epistemic separation | **No (Strictly Deterministic)** | `src/prototype/sentinel-verification.ts` |
| Allowlisted action permission gates & state persistence | **No (Strictly Deterministic)** | `src/prototype/sentinel-policy.ts` & `src/prototype/workspace.ts` |
| Emergency alert trigger, consent & missed check-in timers | **No (Strictly Deterministic)** | `src/prototype/workspace.ts` & `src/modules/emergency/` |
| Route risk fusion & `UNKNOWN` gating | **No (Weighted Heuristic Models)** | `ThreatFusionEngine`, `ThreatAssessmentService`, `RouteRiskService` |
| Firestore/Storage authorization & erasure | **No (Rules & Admin SDK)** | `firestore.rules`, `storage.rules`, `DataErasureService` |

See also [MODEL_CARD.md](MODEL_CARD.md), [DATA_CARD.md](DATA_CARD.md), [docs/GEMINI_INTEGRATION.md](docs/GEMINI_INTEGRATION.md), and [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md).
