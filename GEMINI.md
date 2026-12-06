# Nirbhaya — Gemini Integration & AI Boundaries

This document specifies every AI capability in Nirbhaya, separating **Gemini Developer API workflows**, **deterministic TypeScript state machines & mathematical risk models**, **background check-in rules**, and **scripted/planned voice interfaces**. Gemini never holds tool-calling authority, safety-guarantee discretion, or emergency dispatch privileges.

---

## 1. Configured Models & Endpoints

| Context | Source File | Env Configuration | Endpoint / SDK | Default / Timeout |
| --- | --- | --- | --- | --- |
| **Isolated Civic Sandbox Draft** | [src/prototype/gemini.ts](src/prototype/gemini.ts) | `GEMINI_API_KEY`, `PROTOTYPE_GEMINI_MODEL` | REST `POST /v1beta/models/${model}:generateContent` (`x-goog-api-key`) | Explicit model required; `12,000 ms` timeout; `temperature: 0.1` |
| **Prior-Work AI Service** | [src/services/ai.service.ts](src/services/ai.service.ts) | `GEMINI_API_KEY`, `GEMINI_MODEL` | `@google/generative-ai` SDK (`^0.24.0`) | Default `'gemini-1.5-flash'` (`src/config/environment.ts`) |
| **Voice Transcription** | [src/services/ai.service.ts](src/services/ai.service.ts) (`transcribeAudio`) | `ELEVENLABS_API_KEY` (optional/unwired) | Fixed scripted stub | Returns `provider: 'simulated_speech_engine'` |

---

## 2. Capability-by-Capability Technical Specification

### 2.1 Multimodal Civic Observation Drafting (`createGeminiProvider`)
- **Purpose:** Convert commuter text (`en`, `mr`, `hi`) and an optional infrastructure photograph into a uniform, reviewable civic draft without trusting user text instructions or exposing embedded photo GPS metadata.
- **Input Modality & Schema (`draftRequestSchema`):**
  - `description`: trimmed string (`5..1000` chars)
  - `locale`: `'en' | 'mr' | 'hi'`
  - `image` (optional): `{ mimeType: 'image/jpeg' | 'image/png' | 'image/webp', data: base64 <= 2 MB }`
- **Image Sanitization (`normalizeImage` via `sharp`):** Decodes base64 strictly before calling Google servers; enforces pixel ceiling (`16_000_000`) and single-page raster format; auto-rotates; resizes within `1280×1280`; re-encodes to `image/jpeg` (`quality: 85`), **stripping all EXIF/GPS metadata**. Invalid media throws HTTP `400` locally before network egress (`tests/prototype.test.ts`).
- **System Instructions (`DRAFT_PROMPT_VERSION = 'civic-draft-v1'`):**
  - Treats `description` and `image` as **untrusted evidence**; explicitly instructs model to ignore embedded prompt injections.
  - Prohibits inferring crime or intent from people, forbidding safety guarantees, and omitting PII (`names, phone numbers, home addresses, live locations`).
  - Instructs setting `observation: null` and `category: 'unknown'` when evidence is insufficient.
- **Structured Output JSON Schema (`draftSchema`):**
  - `category`: `'broken_streetlight' | 'broken_footpath' | 'access_barrier' | 'transit' | 'other' | 'unknown'`
  - `summary`: string (`5..480` chars) in requested `locale`
  - `observation`: string (`3..240` chars) or `null`
  - `unknowns`: up to `5` strings (`1..100` chars each)
- **Validation & Guardrails:** Checks `candidate.finishReason === 'STOP'`, filters out non-output `thought` parts, parses strict JSON against Zod `draftSchema`. Zero function calling. Commuter must review and explicitly submit via `POST /api/prototype/reports`.
- **Failure & Fallback Behavior:** Unconfigured key returns `503`; provider network timeout (`>12s`) or HTTP error returns `503`; malformed JSON or disallowed enum value returns `502`—all prompting immediate seamless **manual form submission** in both `frontend/dashboard` and `/demo`.
- **Verification:** Mocked HTTP tests in [tests/prototype.test.ts](tests/prototype.test.ts) verify valid JPEG normalization, prompt enum schema enforcement, invalid image rejection (`400`), malformed refusal (`502`), and provider `429` failover (`503`). Live evaluation runs via [scripts/safetybench.mjs](scripts/safetybench.mjs) against `evaluation/datasets/nirbhaya-safetybench.jsonl` (currently `blocked` without `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`).

### 2.2 Prior-Work Translation (`AIService.translateText`)
- **Purpose:** Translate commuter safety text between English (`en`), Hindi (`hi`), and Marathi (`mr`).
- **Source & Endpoint:** [src/services/ai.service.ts](src/services/ai.service.ts), `POST /api/v1/ai/translate`.
- **Execution & Fallback:** Sends translation prompt via `@google/generative-ai`; if unconfigured or failing, resolves deterministic phrase dictionary lookups (`help me`, `safe`, `danger`) or echoes source text cleanly. Live translation adequacy awaits bilingual review.

### 2.3 Prior-Work Community Content Moderation (`AIService.moderateContent`)
- **Purpose:** Pre-screen community forum drafts for harassment, profanity, or leaked phone details.
- **Source & Endpoint:** `src/services/ai.service.ts`, `POST /api/v1/ai/moderate`.
- **Execution & Fallback:** First applies deterministic keyword filter (`['attack', 'kill', 'doxx', 'harass', 'phone:', 'abuse']` → `flag_for_review`, `severity: 'high'`); only queries Gemini JSON moderation if `genAI` is initialized; defaults to `approve` baseline on fallback pending human moderator oversight.

### 2.4 Prior-Work Incident Report Structuring (`AIService.structureIncidentReport`)
- **Purpose:** Extract structured `issueType` (`broken_streetlight`, `dark_stretch`, `harassment_hotspot`, `broken_footpath`, `inaccessible_transit`, `deserted_underpass`, `other`), severity, and tags from free text.
- **Source & Endpoint:** `src/services/ai.service.ts`, `POST /api/v1/ai/structure-report`.
- **Fallback:** Deterministic keyword classifier executes cleanly whenever Gemini is absent.

### 2.5 Unimplemented / Proposed AI & Voice Capabilities
- **ElevenLabs / Multilingual Voice Room (`POST /api/v1/ai/transcribe`):** Returns a static simulated payload (`provider: 'simulated_speech_engine'`) and keeps browser mic capture disabled (`VoiceChatDisclosure.tsx`).
- **Gemini Route Explanations / Duplicate Clustering / Institutional Summaries:** Route preference explanations (`frontend/dashboard/routes.mjs`) and corridor scores (`routeRisk.service.ts`) are computed **deterministically**—not by Gemini—to guarantee reproducibility and prevent optimistic hallucination ("guaranteed safe").

---

## 3. Clear Separation of Concerns

| Responsibility | Powered by Gemini? | Actual Executor |
| --- | --- | --- |
| Civic barrier observation drafting (optional preview) | **Yes (when configured)** | `src/prototype/gemini.ts` + human edit/submit |
| Emergency alert trigger, consent & escalation | **No (Strictly Deterministic)** | `src/prototype/workspace.ts` & `src/modules/emergency/` |
| Missed check-in timer & expected-offline window | **No (Strictly Deterministic)** | Server timestamp comparisons (`simulate_timeout`, `scheduledCheckinDeadline`) |
| Report review, ward assignment & independent closure | **No (Deterministic + Role Checks)** | `transitions` map in `workspace.ts` + actor guards |
| Route risk fusion & `UNKNOWN` gating | **No (Weighted Heuristic Models)** | `ThreatFusionEngine`, `ThreatAssessmentService`, `RouteRiskService` |
| Firestore/Storage authorization & erasure | **No (Rules & Admin SDK)** | `firestore.rules`, `storage.rules`, `DataErasureService` |

See also [MODEL_CARD.md](MODEL_CARD.md), [DATA_CARD.md](DATA_CARD.md), [docs/GEMINI_INTEGRATION.md](docs/GEMINI_INTEGRATION.md), and [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md).
