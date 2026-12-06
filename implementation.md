# Nirbhaya — Engineering Implementation Report

This document traces every Nirbhaya product module directly to its source implementation, algorithms, data validation schemas, error handling, and honest execution boundaries. Algorithms that are *not* present in source code (for example, PostGIS SQL queries or DBSCAN clustering) are explicitly omitted from implemented claims.

---

## 1. Standalone Civic Accountability Sandbox (`src/prototype/`)

- **Objective:** Provide a zero-credential, deterministic, reproducible civic report-to-closure and consent-driven journey demonstration.
- **Files:** [src/prototype/server.ts](src/prototype/server.ts), [src/prototype/routes.ts](src/prototype/routes.ts), [src/prototype/workspace.ts](src/prototype/workspace.ts), [src/prototype/store.ts](src/prototype/store.ts).
- **State Machine & Data Model:**
  - `Workspace`: `{ actor, expiresAt (now + 2h), reportClockOffset, reports, journey, privateNote? }`.
  - Report statuses: `submitted` → `reviewed` | `rejected` → `confirmed` → `assigned` → `action_recorded` → `resolved` → `reopened` | `expired`.
  - Enforced by deterministic transition lookup `transitions` in `workspace.ts` (`requireActor` + valid `from` status array + mandatory repair/verification notes `min 8..300` chars).
- **Persistence & Concurrency:**
  - `MemoryWorkspaceStore`: Stores up to `500` active workspaces with opportunistic expiry eviction and `structuredClone` per mutation.
  - `FirestoreWorkspaceStore`: Uses a dedicated non-production GCP project (`PROTOTYPE_FIRESTORE_PROJECT !== 'nirbhaya-safety-prod'`), sets `deleteAfter` for TTL cleanup, and executes `runTransaction` to deduplicate concurrent requests safely.
- **Idempotency & Security Controls:** Submission `requestId` UUIDs and journey `actionIds` (`${actor}:${requestId}`) prevent duplicate writes; `Sec-Fetch-Site: cross-site` mutations return HTTP `403`.

---

## 2. Gemini Multimodal Drafting & Prior-Work AI Service

- **Prototype Gemini Adapter ([src/prototype/gemini.ts](src/prototype/gemini.ts)):**
  - **Model & Endpoint:** Calls Google Generative Language REST API (`POST /v1beta/models/${model}:generateContent`) configured via `PROTOTYPE_GEMINI_MODEL` and `GEMINI_API_KEY`.
  - **Image Normalization (`normalizeImage`):** Validates base64 byte budget (`<= 2 MB`), decodes with `sharp(..., { failOn: 'warning', limitInputPixels: 16_000_000 })`, verifies format (`jpeg`/`png`/`webp`, single page), auto-rotates, resizes inside `1280×1280`, and re-encodes as `image/jpeg` (`quality: 85`), stripping all EXIF metadata.
  - **Schema & Fallback:** Uses `temperature: 0.1`, `AbortSignal.timeout(12_000)`, `responseJsonSchema`, and Zod `draftSchema.parse(...)` checking `category`, `summary` (`5–480`), `observation` (`3–240 | null`), and `unknowns` (up to `5` strings). Any HTTP error, timeout, or schema failure throws `PrototypeError` `502`/`503` prompting immediate manual submission.
- **Prior-Work AI Service ([src/services/ai.service.ts](src/services/ai.service.ts)):**
  - Uses `@google/generative-ai` SDK (`env.GEMINI_MODEL`, default `gemini-1.5-flash`) for `translateText`, `moderateContent` (paired with keyword pre-screening), and `structureIncidentReport` (paired with deterministic keyword rules), falling back cleanly when credentials are unset.
  - `transcribeAudio`: Explicitly returns a fixed stub (`provider: 'simulated_speech_engine'`) as live ElevenLabs / STT is not yet connected.

---

## 3. Geospatial Math, Threat Fusion & Route Comparison

- **Geospatial Primitives ([src/utils/geospatial.ts](src/utils/geospatial.ts)) — Actual Implemented Math:**
  - **Haversine Surface Distance (`calculateHaversineDistance`):** Computes Earth sphere distance (`R = 6,371,000 m`) between coordinate pairs in meters.
  - **Differential-Privacy Coordinate Quantization (`quantizeCoordinates`):** Rounds latitude/longitude to `3` decimal places (`~110 m` grid) before threat proximity logging and nearby lookups.
  - **Base32 Geohash Encoding (`encodeGeohash`):** 6-character binary-subdivision geohashes for seeded/ingested OSM spatial buckets.
  - **Point-to-Polyline Proximity (`pointToSegmentDistance`, `isPointNearPolyline`):** Flat-earth local cross-track projection measuring perpendicular distance in meters from any hazard/amenity coordinate to candidate walking segments.
  - *Note on External Terminology:* Nirbhaya does **not** execute PostgreSQL/PostGIS SQL queries or DBSCAN unsupervised clustering in this codebase; proximity grouping uses Haversine radii (`300m` / `500m` / `1500m`) and polyline cross-track filtering over Firestore/memory caches.
- **Weighted Threat Fusion ([src/services/threatAssessment.service.ts](src/services/threatAssessment.service.ts), [src/services/threatFusion.service.ts](src/services/threatFusion.service.ts)):**
  - **Model A (Local Hazards):** Sums `baseSeverity × civicFactor × distanceFactor × verificationWeight × timeDecayWeight` over hazards within `500 m`, compressed via logistic sigmoid `1 / (1 + exp(-2.5 * (score - 0.5)))`. Resolved civic issues receive a `0.15` discount (`85%` reduction).
  - **Model B (Historical NCRB Context):** District crime rate normalized linearly (`rate / 100`, floored at `0.1`, capped strictly at **15%** total fusion weight; invariant forces score cap `<= 0.55` AMBER whenever `modelA.activeReportsCount === 0` so history alone cannot raise ORANGE/RED alerts).
  - **Model C (Corridor Amenities):** Weighs nearest assistance center proximity (`65%`) and unmapped corridor ratio (`35%`).
  - **Model Env (Open-Meteo Lighting & Weather):** Night/weather adjustment (`openMeteo.service.ts`).
  - **Fusion & Epistemic Gating:** If `dataCoverage < 0.3`, returns `threatLevel: 'UNKNOWN'` and `threatScore: -1`. Otherwise fuses `0.55A + 0.15B + 0.20C + 0.10Env` (corridor) or `0.65A + 0.15B + 0.20Env` (point).
- **Route Comparison ([src/services/routeRisk.service.ts](src/services/routeRisk.service.ts) & [frontend/dashboard/routes.mjs](frontend/dashboard/routes.mjs)):** Ranks candidate polylines by ascending threat score while filtering unmapped/expired observations into explicit `UNKNOWN` notices. Live OSRM polyline fetching runs client-side in `PuneSafetyMap.tsx` with graceful fallback.

---

## 4. Emergency Coordination & Device Continuity (`src/modules/emergency/`)

- **Objective:** Deterministic, consent-enforced safety journeys and sub-20ms SOS alert persistence.
- **Implementation ([emergency.service.ts](src/modules/emergency/emergency.service.ts)):**
  - Prevents duplicate active sessions (`ConflictError 409`), captures `clientPlatform: 'pwa' | 'native_android' | 'native_ios'`, attaches explicit browser freezing `trackingLimitationNotice`, resolves `authorizedContactIds` dynamically from active circles (`trustedCircles`), and generates a per-session `sharingToken`.
  - Heartbeat & Check-In handlers classify `locationState` (`CURRENT`, `STALE`, `BACKGROUND_RESTRICTED`, `UNAVAILABLE`, `PERMISSION_DENIED`, `UNKNOWN`).
  - SOS triggers enforce 60-second `idempotencyKey` deduplication and log delivery states honestly (`REQUEST_ACCEPTED`, `ALERT_PERSISTED`, `NOTIFICATION_QUEUED`, `PROVIDER_ACCEPTED`, `DEVICE_ACKNOWLEDGED`, `DELIVERY_FAILED`) with `policeStationDispatched: false`.

---

## 5. Community, Web of Trust & Direct Messaging (`src/modules/community/`, `messaging/`)

- **Community (`community.service.ts`, `community.routes.ts`):** Handles Firestore-persisted communities, threaded posts, comments, upvotes/downvotes (protected by Firestore Rules against author score tampering), local safety walking events (`events`), shared metro `pods`, peer `vouch`, and `referrals` trust summaries.
- **Messaging (`messaging.service.ts`):** Enforces `participantUserIds` membership on `/conversations` and `/messages`; client-side direct Firestore writes to `messages` are blocked (`allow write: if false`).

---

## 6. Civic Reports, Private Evidence & Institutional Cases (`src/modules/reports/`, `pilot/`)

- **Reports & Evidence (`reports.service.ts`):** Separates public moderated hazard records (`infrastructureReports`), community corroborations (`reportVerifications`), tenant-scoped maintenance tickets (`civicCases`), and strict owner-only metadata (`privateEvidence`) paired with `private_evidence/{uid}` storage rules.
- **Pilot Institutional Overview (`pilotPlatform.service.ts`):** Aggregates operational metrics across 5 Pune pilot corridors while cleanly labeling static reference datasets vs live operational telemetry (`REAL_OPERATIONAL_DATA` vs `STATIC_REFERENCE_DATA`).

---

## 7. Authentication & 48-Hour Data Erasure (`src/modules/auth/`, `dataErasure.service.ts`)

- **Profile Creation (`auth.service.ts`):** Verifies Firebase Auth UID, enforces non-privileged `roles: ['user']`, handles unique username checks cleanly (`Username is already taken` verified in E2E).
- **Data Erasure (`dataErasure.service.ts`):** `requestAccountDeletion` immediately locks Firebase Auth (`disabled: true`, `revokeRefreshTokens`), sets `accountStatus: 'deletion_pending'`, creates an idempotent `deletionJobs` document (`48h` SLA, `maxRetries: 3`), purges user records + Cloud Storage blobs, and leaves only anonymized compliance audit trails.

---

## 8. Product React 19 SPA (`frontend/web/src/`) & Standalone Dashboard (`frontend/dashboard/`)

- **Standalone Dashboard (`frontend/dashboard/workspace.mjs`):** Minimal DOM helper suite (`textContent`/`replaceChildren`) rendering role switcher, report creation/review/closure, route preference filter, journey controls, and private notes; bundled via `esbuild` into `public/prototype/workspace.js`.
- **Product React SPA (`frontend/web/src/`):**
  - **Interactive 3D & Theme (`Hero3DMobilityScene.tsx`, `Interactive3DCard` in `Primitives.tsx`, `index.css`):** Interactive Three.js WebGL lotus/orbital corridor canvas (`[data-testid="hero-3d-canvas"]`) with drag-to-orbit, view toggles (`All 3D` / `Circles` / `Corridors`), reduced-motion guard, and automatic `HeroVectorFallback`, alongside mouse-tracking CSS 3D tilt cards and harmonized light/dark theme tokens.
  - **Dual-Engine Map (`PuneSafetyMap.tsx`, `GoogleSafetyMap.tsx`, `lib/gmaps.ts`):** Interactive engine switcher between **OpenStreetMap/Leaflet**, **Google Maps JS SDK** (runtime loader reading non-secret `/api/system/maps-config`, `VITE_GOOGLE_MAPS_API_KEY`, or session key, with `window.gm_authFailure` handling), and **3D Orbit**.
  - **Charts & Evaluation (`NirbhayaCharts.tsx`, `ExtraPages.tsx`):** Recharts radar, area, stacked bar, donut, funnel, heatmap, and live `/evaluation` feature/test distribution visualizations fed directly by `FEATURES.json` & `EVALUATION.json`.
  - **Localization (`lib/i18n.ts`):** Runtime EN/MR/HI selector persisted in `localStorage` synchronizing `<html lang="...">`.
