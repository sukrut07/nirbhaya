# Nirbhaya Requirements Audit (PromptWars Sentinel S01–S12 & Platform R01–R20)

This audit traces both the **PromptWars x HackAegis** multimodal Sentinel requirements (`S01–S12`) and foundational **Nirbhaya** platform safety/privacy requirements (`R01–R20`) directly to source files, runtime enforcement, automated verification, and remaining honest limitations.

---

## Part 1 — PromptWars Multimodal Sentinel Pipeline (`S01–S12`)

| ID | Requirement | Status | Implementation Surface | Automated Verification | Honest Limits |
| --- | --- | --- | --- | --- | --- |
| `S01` | Audio-only, image-only, text-only, and multimodal intake (EN/MR/HI/mixed) | `verified` | `SentinelIntakePanel.tsx`, `VoiceNote.tsx`, `sentinel-schemas.ts` | `tests/sentinel.test.ts`, `browser-tests-web/react-sentinel.spec.ts` | Browser mic audio in headless CI uses synthetic MediaStream/fixtures |
| `S02` | Real voice audio Blob capture & base64 upload up to 4 MB / 60s | `verified` | `VoiceNote.tsx`, `sentinel-media.ts`, `api.ts` | `tests/sentinel.test.ts` (WAV/WebM magic-byte validation), `react-sentinel.spec.ts` | Hardware microphone quality depends on client OS permissions |
| `S03` | Image & screenshot validation + EXIF/GPS metadata stripping | `verified` | `sentinel-media.ts` (`sharp` re-encode), `gemini.ts` | `tests/sentinel.test.ts`, `tests/prototype.test.ts` | Client still sees temporary local preview prior to submit |
| `S04` | Parallel public context enrichment (Pune assistance facilities + Open-Meteo) | `verified` | `sentinel-context.ts` (5-min TTL cache, `AbortController`) | `tests/sentinel.test.ts` (disabled cleanly in `NODE_ENV=test`) | Non-Pune global coordinates use nearest configured baseline facilities |
| `S05` | Gemini structured extraction with timeout, single retry, and request deduplication | `blocked_configuration` (mock `verified`) | `sentinel-gemini.ts`, `sentinel-service.ts` | `tests/sentinel.test.ts` (retry on `503`, fail-closed on malformed JSON, in-flight dedup) | Live inference needs `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL` |
| `S06` | Deterministic manual fallback keeping full workflow functional without AI | `verified` | `POST /api/prototype/sentinel/manual`, `sentinel-service.ts` | `tests/sentinel.test.ts`, `react-sentinel.spec.ts` | Manual classifier uses bounded multilingual keyword heuristics |
| `S07` | Epistemic separation (*Claims*, *Observations*, *Metadata*, *Unknowns*, *Corroboration*) | `verified` | `sentinel-verification.ts`, `SentinelIncidentView.tsx` | `tests/sentinel.test.ts` (verification downgrade/corroboration checks) | Never auto-marks AI text as independently corroborated |
| `S08` | Deterministic GPS freshness & corridor corroboration/expiry checks | `verified` | `sentinel-verification.ts`, `workspace.ts` | `tests/sentinel.test.ts` | Sandbox uses synthetic Pune segments |
| `S09` | Permission-gated allowlisted action execution with `requestId` idempotency | `verified` | `sentinel-policy.ts`, `SentinelIncidentView.tsx` | `tests/sentinel.test.ts`, `react-sentinel.spec.ts` | No autonomous `112` dial or external SMS broadcast |
| `S10` | Real end-to-end sandbox state persistence (`submit_civic_observation` -> 5-role queue, private note) | `verified` | `sentinel-policy.ts`, `routes.ts`, `SandboxReports.tsx` | `tests/sentinel.test.ts`, `react-sentinel.spec.ts` | Persisted to sandbox store (`MemoryWorkspaceStore` / dedicated Firestore) |
| `S11` | Production Vercel deployment & API crash resilience (`VERCEL=1`, lazy `sharp`, ADC guard) | `partial` | `vercel.json`, `src/app.ts`, `src/prototype/gemini.ts`, `frontend/web/src/services/api.ts` | `tests/qualityParameters.test.ts` + post-push live probe on `nirbhaya-ebon.vercel.app` | Live Gemini route still requires `GEMINI_API_KEY` on Vercel |
| `S12` | Automated WCAG AA accessibility, Escape dialogs, reduced-motion, bundle efficiency | `verified` | `SentinelIncidentView.tsx`, `DeferredViewport`, `PuneSafetyMap.tsx` | `react-sentinel.spec.ts`, `scripts/performance.mjs` | Physical screen-reader handset audit pending |

---

## Part 2 — Foundational Safety & Civic Platform (`R01–R20`)

| ID | Requirement | Status | Implementation & Verification |
| --- | --- | --- | --- |
| `R01` | Immediate zero-login civic sandbox + field-note handoff | `verified` | `DemoSandboxPage.tsx`, `SentinelPreview.tsx`, `browser-tests/prototype.spec.ts` |
| `R02` | Ephemeral local/Sentinel voice recording playback | `verified` | `VoiceNote.tsx` + CSP `mediaSrc: ["'self'", "blob:"]`, `tests/sentinel.test.ts` |
| `R03` | Live Gemini multimodal cloud inference | `blocked_configuration` | `src/prototype/gemini.ts`, `sentinel-gemini.ts`, `scripts/safetybench.mjs` (`GEMINI_API_KEY` required) |
| `R04` | Multilingual UI & input (EN / MR / HI) | `verified` | `SentinelIntakePanel.tsx`, `tests/sentinel.test.ts`, `prototype.spec.ts` |
| `R05` | 5-role non-self-closing civic workflow | `verified` | `src/prototype/workspace.ts` (`resident -> reviewer -> neighbour -> officer -> reviewer`) |
| `R06` | Structured JSON incident & observation export | `verified` | `SentinelIncidentView.tsx`, `SandboxReports.tsx`, `react-sentinel.spec.ts` |
| `R07` | Route preference filtering & `Unknown` honesty | `verified` | `frontend/dashboard/routes.mjs`, `SandboxReports.tsx`, `threatFusion.service.ts` |
| `R08` | Consent-first trusted circles (`shareRedWithParent` & `revoke_friend`) | `verified` | `workspace.ts`, `tests/prototype.test.ts`, `prototype.spec.ts` |
| `R09` | Discreet Yellow Ping, Red SOS & `expected_shutdown` grace window | `verified` | `workspace.ts`, `emergency.service.ts`, `tests/prototype.test.ts`, `e2e.test.ts` |
| `R10` | SafetyDock & `tel:112` / `tel:181` / SMS confirmation handoffs | `verified` | `SafetyDock.tsx`, `SentinelIncidentView.tsx`, `scripts/verify-web-browser.mjs` |
| `R11` | Cross-user & ward isolation (`outsider` blocked `403`, private note owner-only) | `verified` | `src/prototype/workspace.ts`, `tests/prototype.test.ts` |
| `R12` | Firebase Firestore & Storage Security Rules (Phase 12 moderator boundaries) | `verified` | `firestore.rules`, `storage.rules`, `tests/firebase-policy.test.mjs` |
| `R13` | Prompt-injection defense & zero AI tool-calling authority | `verified` | `sentinel-gemini.ts`, `gemini.ts`, `tests/prototype.test.ts`, `tests/sentinel.test.ts` |
| `R14` | Geo coordinate quantization (~110m) & EXIF/GPS image stripping | `verified` | `src/utils/geospatial.ts`, `sentinel-media.ts`, `gemini.ts` |
| `R15` | 48-hour user data erasure queue (`DataErasureService`) | `implemented` | `src/services/dataErasure.service.ts`, prior-work API |
| `R16` | Three.js 3D mobility scene + Leaflet + Google Maps SDK graceful fallback | `verified` | `Hero3DMobilityScene.tsx`, `PuneSafetyMap.tsx`, `GoogleSafetyMap.tsx` |
| `R17` | Community forums, metro pods, meetups & explicit simulated voice disclosure | `partial` | `CommunityModulesPages.tsx`, `VoiceChatDisclosure.tsx` |
| `R18` | Responsive 320px–1600px layout + WCAG 2.0/2.1 A/AA light & dark themes | `verified` | `prototype.spec.ts`, `react-sentinel.spec.ts` (`@axe-core/playwright`) |
| `R19` | Public HTTPS cloud hosting (`https://nirbhaya-ebon.vercel.app`) | `partial` | Multi-service `vercel.json` + Express & Vite builds; verified post-deploy in `FINAL_QA_REPORT.md` |
| `R20` | Machine-readable AI discovery & verifiable claims (`/llms.txt`, `EVALUATION.json`) | `verified` | `scripts/verify-docs.mjs`, `OpenAPI 3.1`, `FEATURES.json` |
