# <img src="public/assets/nirbhaya.svg" width="36" alt="Nirbhaya lotus emblem"> Nirbhaya

**Freedom in Every Step. · Women Backing Women.**

Nirbhaya is a privacy-conscious multimodal safety coordination, informed urban mobility, consent-scoped trusted-circle continuity, and civic accountability platform. Built for **PromptWars x HackAegis** (`https://hack2skill.com/event/promptwars-x-hackaegis-promptarena-pune`) as a Gemini-powered universal bridge converting messy real-world inputs (voice audio, photos, screenshots, multilingual text, opt-in GPS, weather/corridor context) into structured, deterministically verified, life-saving actions, while preserving transparent attribution to its Pune Metro prior-work baseline.

**Repository:** <https://github.com/sukrut07/nirbhaya>

**Live Public Deployment:** <https://nirbhaya-ebon.vercel.app/> *(unified multi-service `vercel.json` routing React 19 Vite SPA + Express API; live Gemini inference on cloud hosts requires `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`)*  
**Interactive Local Sandboxes:** `http://localhost:5173/demo` (React SPA) · `http://localhost:8080/prototype` (Standalone container) · `http://localhost:5173/evaluation` (Evaluation dashboard)

---

Try the [Sentinel field-note walkthrough](DEMO_GUIDE.md) to move from a commuter observation to a reviewed sandbox report.

## Try Nirbhaya locally

Use Node.js 24, npm and Java 21 or later for the Firebase emulators. From the repository root, run:

```sh
npm ci
npm --prefix frontend/web ci
npm run dev
```

Open [the homepage](http://localhost:5173/) and select **Preview a field note**. Choose a fictional example and open it in Sentinel. On phones, the public bottom bar provides Home, Community, Sentinel, Safety and Guide shortcuts. Guide offers a three-stop walkthrough. Cards appear as you scroll and respect the device’s reduced-motion setting.

### From field note to civic action

```mermaid
flowchart LR
    A[Describe a route condition] --> B{Draft method}
    B -->|Manual entry| C[Review observation and unknowns]
    B -->|Gemini configured| D[Text and optional image]
    D --> E[Validate structured draft]
    E --> C
    C -->|Commuter submits| F[Sandbox report queue]
    F --> G[Moderator review]
    G --> H[Neighbour confirmation]
    H --> I[Officer records corrective action]
    I --> J[Independent closure review]
```

Voice notes support local recording and playback. The commuter chooses which details to enter into the report. The queue includes case history and a downloadable observation record.

### Where data goes

```mermaid
flowchart TD
    Web[React frontend] --> Demo[Sentinel demo]
    Web --> Product[Personal and institutional workspaces]
    Demo -->|Sandbox session cookie| Civic[Isolated civic API]
    Civic --> Store[Memory or dedicated prototype Firestore]
    Civic -->|Optional draft request| AI[Gemini]
    Product -->|Firebase Auth token| API[Product API]
    API --> DB[Product Firestore]
```

The [demo guide](DEMO_GUIDE.md), [QA report](FINAL_QA_REPORT.md) and [requirements audit](REQUIREMENTS_AUDIT.md) describe the reproducible workflow, tested behavior and provider limitations.

### Project history

This repository imports the work of Sushrut Kale and sukrut07 from [the original project at the import revision](https://github.com/Sushrut-Kale/metrodemo/tree/a08847f). Codex assisted with the frontend changes, browser verification and documentation.

## Navigation & Evaluation Index

All core architectural, compliance, AI, feature-traceability, and verification files live directly at the repository root:

| Category | Primary Document | Purpose |
| --- | --- | --- |
| **Competition Alignment** | [JUDGING_ALIGNMENT.md](JUDGING_ALIGNMENT.md) | Traces PromptWars x HackAegis 6 scoring categories & prior-work attribution to verified code |
| **Feature Register** | [FEATURES_MATRIX.md](FEATURES_MATRIX.md) · [FEATURES.json](FEATURES.json) | Complete status register (24 canonical IDs across verified, sandbox, partial, planned, gated) |
| **AI & Gemini Context** | [GEMINI.md](GEMINI.md) · [MODEL_CARD.md](MODEL_CARD.md) · [DATA_CARD.md](DATA_CARD.md) | Multimodal drafting adapter, prompt guardrails, fallback rules, and SafetyBench dataset card |
| **Architecture & APIs** | [ARCHITECTURE.md](ARCHITECTURE.md) · [API_AND_ROUTES.md](API_AND_ROUTES.md) · [openapi.json](openapi.json) | Dual-surface system design, 11 Mermaid data-flow diagrams, and full route contracts |
| **Security & Limits** | [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md) · [LIMITATIONS.md](LIMITATIONS.md) · [SECURITY.md](SECURITY.md) | Consent boundaries, Firestore/Storage Rules, 12-threat model, and honest engineering bounds |
| **QA & Evidence** | [TESTING_AND_QA.md](TESTING_AND_QA.md) · [EVALUATION.json](EVALUATION.json) | Reproducible Jest, Playwright, Axe, Lighthouse, and Firebase Emulator test results |
| **Implementation & Plan** | [implementation.md](implementation.md) · [plan.md](plan.md) · [DEMO.md](DEMO.md) | Module algorithms, P0–P2 roadmap, and repeatable end-to-end walkthroughs |
| **Strategy & Impact** | [INNOVATION.md](INNOVATION.md) · [IMPACT.md](IMPACT.md) · [BUSINESS_MODEL.md](BUSINESS_MODEL.md) | Competitor matrix, mathematical KPIs, and privacy-preserving B2C/B2B/B2G sustainability |
| **AI & Web Discovery** | [ROBOT.md](ROBOT.md) · [llms.txt](llms.txt) · [llms-full.txt](llms-full.txt) · [ai.txt](ai.txt) · [humans.txt](humans.txt) · [robots.txt](robots.txt) · [sitemap.xml](sitemap.xml) · [security.txt](.well-known/security.txt) | Machine-readable indexes, AI/crawler policies, provenance, and [PROJECT_MANIFEST.json](PROJECT_MANIFEST.json) |
| **Governance & Reuse** | [AGENTS.md](AGENTS.md) · [LICENSE](LICENSE) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md) · [CITATION.cff](CITATION.cff) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Contributor policies, Git discipline, third-party licenses, and repository status |

---

## Executive Summary

Conventional women's safety apps activate **only after a crisis begins**—often triggering indiscriminate blasts to family contacts without verifying consent, ignoring everyday civic hazards, or monetizing sensitive location trails. Nirbhaya replaces reactive panic-only patterns with an integrated ecosystem across four connected layers:

1. **Community & Web of Trust:** Women-centric peer forums, commute pods, safety walk events, peer vouching, and karma incentives that make everyday coordination natural rather than fear-driven.
2. **Privacy-First Trusted Circles & Continuity:** Deterministic server-enforced consent presets (`Friends First`, `Private Outing`, `Red SOS Escalation`), friends-first escalation before optional parent escalation, simulated heartbeat/expected-offline continuity, and explicit foreground-only browser tracking disclosures.
3. **Preference-Aware Mobility & Multimodal Civic Reporting:** English, Marathi, and Hindi observation intake (`src/prototype/gemini.ts` when Gemini is configured, with seamless manual fallback), route risk & accessibility filtering, and a 3-way map experience (**OpenStreetMap / Leaflet**, **Google Maps SDK**, and **Three.js 3D Orbit**).
4. **Closed-Loop Institutional Accountability:** Strict actor separation from report submission → moderator screening → neighbour corroboration → ward officer remediation evidence → **independent** reviewer closure or reopening. Missing or expired evidence explicitly displays as **Unknown** (`never "Safe"`).

---

## Problem Statement

Urban commuters—especially women, gender-diverse riders, and commuters needing step-free transit access—face systemic gaps across existing tools:

| Barrier | Why Existing Tools Fall Short |
| --- | --- |
| **Reactive Emergency Apps** | Most apps only offer a post-crisis panic button, failing to help prevent risky corridor choices or coordinate everyday check-ins. |
| **Fragmented Public-Space Data** | Streetlight outages, broken footpaths, and inaccessible ramps sit scattered across informal chats without verification or expiry. |
| **Invasive Location Tracking** | Continuous family tracking erodes adult autonomy, creating pressure to mute or uninstall safety tools during social outings. |
| **Lack of Verified Community Support** | Public social forums expose users to impersonation and harassment; standalone SOS tools lack peer trust graphs. |
| **Unreachable-Phone Ambiguity** | When a handset dies or enters a metro tunnel/dead zone, family apps either miss distress or spam false alarms without distinguishing expected offline windows. |
| **Language & Literacy Barriers** | Civic portals default to formal English forms, excluding commuters most fluent in Marathi or Hindi voice/short text notes. |
| **Inaccessible Public Infrastructure** | Mainstream routing engines optimize shortest driving/walking time while ignoring step-free access, lighting, or active repair closure. |
| **Weak Institutional Accountability** | Municipal tickets close unilaterally ("self-marked resolved") without independent verification or corridor status updates. |
| **Unsafe Incident Documentation** | Screenshots and audio clips stored in standard gallery folders leak metadata or can be lost; private records lack strict owner isolation. |

---

## Features

For exact verification status (`verified`, `implemented`, `sandbox`, `partial`, `blocked_configuration`, `approval_required`, `planned`), source paths, and test coverage across all 26 canonical capabilities, see [FEATURES_MATRIX.md](FEATURES_MATRIX.md), [FEATURES.json](FEATURES.json), and [REQUIREMENTS_AUDIT.md](REQUIREMENTS_AUDIT.md).

### 1. Nirbhaya Sentinel Multimodal Pipeline (`/demo`, `/prototype`)
- **End-to-End 5-Stage Intent-to-Action Workflow:** Guides users visually through `1. Input → 2. Understanding → 3. Structured Incident → 4. Deterministic Verification → 5. Verified Action`, with 4 synthetic acceptance scenarios (**A: Late-night following voice note**, **B: Dark street photo**, **C: Harassing DM screenshot**, **D: Corridor blockage note**).
- **Multimodal & Multilingual Intake (`en` / `mr` / `hi` / mixed):** Accept text, audio-only voice recordings (`VoiceNote.tsx`, MediaRecorder up to 4 MB / 60s), JPEG/PNG/WebP photos/screenshots (`<= 2 MB`), opt-in GPS (`LocationContext`), and bounded non-PII weather/facility hints (`sentinel-context.ts`).
- **Gemini Multimodal Analyzer & Manual Fallback (`src/prototype/sentinel-gemini.ts`, `sentinel-service.ts`):** Strips EXIF/GPS via lazy `sharp`, validates magic bytes (`sentinel-media.ts`), enforces structured JSON output (`sentinelGeminiOutputSchema`), deduplicates identical concurrent requests, retries transient 429/5xx once, and seamlessly degrades to deterministic manual structuring (`/api/prototype/sentinel/manual`) whenever `GEMINI_API_KEY` is absent.
- **Deterministic Verification & Epistemic Separation (`src/prototype/sentinel-verification.ts`):** Never treats Gemini claims as corroborated fact; separates *Reported claims*, *Extracted observations*, *Validated metadata*, and *Uncertain / Unverified* fields while computing GPS freshness (`fresh`, `stale`, `coarse`, `missing`, `consent_withheld`), 15-minute duplicate detection, and corridor corroboration.
- **Allowlisted Action Engine (`src/prototype/sentinel-policy.ts`, `SentinelIncidentView.tsx`):** Enforces explicit permission prerequisites and idempotent `requestId` execution across `open_emergency_dialer_112` (Escape-dismissible Radix confirmation dialog), `prepare_trusted_contact_message`, `share_location_authorized_contacts`, `locate_nearby_assistance_facilities`, `generate_private_incident_record` (saved to workspace `privateNote`), `submit_civic_observation` (persisted into 5-role review queue), and `download_emergency_packet` (JSON export).

### 2. Route Intelligence, Maps & 3D Exploration (`/dashboard/explore`, `/demo`)
- **Preference-Aware Route Context:** Filter verified corridor observations by **Lighting** or **Step-free access**; missing, uncorroborated, or expired segments explicitly surface `Unknown` rather than assuming `"Safe"`.
- **Multi-Engine Spatial Explorer:** Switch across **OpenStreetMap / Leaflet**, **Google Maps JS SDK** (runtime dynamic loader backed by non-secret `/api/system/maps-config`), and an interactive **Three.js 3D Orbit** view (`Hero3DMobilityScene`), with explicit opt-in browser geolocation (`LocationControl`).
- **Deterministic Threat Fusion Engine (`ThreatFusionEngine`):** Combines nearby hazard sigmoid decay (Model A), district historical baselines capped at 15% fusion weight (Model B), Overpass/seeded amenities (Model C), and night/Open-Meteo weather factors (Model Env), returning `UNKNOWN` (`threatScore: -1`) when `dataCoverage < 0.3`.

### 3. Consent-First Safety Circles & Continuity (`/dashboard/safety-circles`, `/dashboard/emergency`, `SafetyDock`)
- **Adult Consent Presets & Instant Revocation:** Server-enforced toggles (`Friends First`, `Private Outing`, `Red SOS Escalation`) separate trusted friends from optional parent escalation (`shareRedWithParent`) and enforce immediate `revoke_friend` access removal.
- **Discreet Yellow Ping, Red SOS & Offline Continuity:** Idempotent deterministic check-in timers (`EmergencyService` and `/api/prototype/journey/action`), 30-minute expected tunnel/battery offline grace windows (`expected_shutdown`), foreground-only browser tracking disclosures (`trackingLimitationNotice`), and a persistent bottom `SafetyDock` with a 3-stop `QuickTour` plus native `tel:112`, `tel:181`, and SMS URI handoffs. *(Automated tests and sandboxes never trigger real 112 dispatch or external SMS delivery.)*

### 4. Community Solidarity, Trust & Institutional Console (`/dashboard/*`, `/institution/*`)
- **Women-Centric Community & Commute Pods:** Moderated discussion threads, optional anonymous posting (`isAnonymous`), voting, safety walk events, Pune Metro commute pods, and direct messaging (`VoiceChatDisclosure` explicitly disables unimplemented live voice rooms).
- **Web of Trust & Defense-in-Depth Privacy:** Peer vouching, contribution karma, QR referral sharing, owner-only `private_evidence/{uid}` Cloud Storage rules ([storage.rules](storage.rules)), Phase 12 moderator isolation from `safetySessions`, `locationUpdates`, `emergencyAlerts`, and `trustedContacts` ([firestore.rules](firestore.rules)), 3-decimal (`~110m`) coordinate quantization, and 48-hour queued account deletion (`DataErasureService`).
- **Tenant-Scoped Institutional Portal (`/institution/*`):** Anonymized ward KPI summaries, `CIVIC-*` case queues, turnaround analytics, and independent closure verification strictly isolated from reporter identities and private notes.

### 5. Public Evaluation, SafetyBench & AI Discoverability (`/evaluation`, `/docs`)
- **Verification & Diagnostics Portal:** Live `/api/system/status` probes, interactive Recharts distributions, expandable `FEATURES.json` & `EVALUATION.json` ledgers, `R01–R20` audit traceability, and the 24-case multilingual `nirbhaya-safetybench.jsonl` evaluation harness.
- **Machine-Readable AI & Web Discovery:** Serves `/llms.txt`, `/.well-known/llms.txt`, `/llms-full.txt`, `/robot.md`, `/ROBOT.md`, `/ai.txt`, `/humans.txt`, `/.well-known/security.txt`, `/robots.txt`, `/sitemap.xml`, `/project-manifest.json`, `/openapi.json`, and Schema.org JSON-LD metadata.

---

## Solution Overview & Implementation Honesty

Nirbhaya cleanly separates **verified interactive workflows**, **local Firebase Emulator / prior-work backend APIs**, **sandbox simulations**, and **approval-gated integrations**:

| Domain | Capabilities & Honest Status | Primary Code Surface |
| --- | --- | --- |
| **Standalone & React Sentinel Sandbox** | **Verified (Jest + Playwright + Axe)**: Multimodal intake (text, voice audio `VoiceNote`, EXIF-stripped image, opt-in GPS) in EN/MR/HI, deterministic verification, epistemic separation, allowlisted policy execution, 5-role civic closure, route preference filtering, private note. | [src/prototype/](src/prototype/), [frontend/dashboard/](frontend/dashboard/), [SentinelIntakePanel](frontend/web/src/pages/extra/sandbox/SentinelIntakePanel.tsx), [DemoSandboxPage](frontend/web/src/pages/extra/sandbox/DemoSandboxPage.tsx) |
| **Full Product React 19 SPA** | **Verified Locally (Browser E2E)**: Public landing (`/`), interactive Three.js 3D hero scene, CSS 3D tilt cards, Auth/Onboarding, Consumer Dashboard (`/dashboard/*`), Community/Pods/Events/Trust/Vouching, Explore Map (Leaflet + Google Maps SDK + 3D Orbit), Institutional Console (`/institution/*`), Dark Mode, EN/MR/HI localization. | [frontend/web/src/](frontend/web/src/) |
| **Multimodal Gemini Analyzer & Drafter** | **Blocked Configuration / Mock-Verified**: Server-side `sentinel-gemini.ts` and `gemini.ts` validate audio magic bytes, strip EXIF/GPS via lazy `sharp` (`1280px` JPEG), deduplicate identical requests, retry transient failures, and enforce strict Zod JSON schemas, seamlessly degrading to deterministic manual processing when `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL` are absent. | [src/prototype/sentinel-gemini.ts](src/prototype/sentinel-gemini.ts), [src/prototype/gemini.ts](src/prototype/gemini.ts), [scripts/safetybench.mjs](scripts/safetybench.mjs) |
| **Trusted Circles, Yellow Ping & Red SOS** | **Sandbox & Emulator Backend Implemented**: Consent-gated alert routing (`shareWithFriend`, `shareRedWithParent`), idempotent SOS triggers (`EmergencyService`), missed check-in escalation, expected offline grace window, and client `tel:` / `sms:` handoffs. Live SMS/carrier/police gateways remain unconfigured. | [src/prototype/workspace.ts](src/prototype/workspace.ts), [src/modules/emergency/](src/modules/emergency/) |
| **Threat & Route Comparison Engine** | **Implemented (Deterministic Weighted Fusion)**: Haversine distance, 3-decimal privacy quantization (~110m), Geohash encoding, point-to-segment polyline proximity, weighted Models A/B/C/Env with 15% cap on historical crime rate and `< 0.3` coverage `UNKNOWN` gating. Route scores are explicitly advisory. | [src/services/routeRisk.service.ts](src/services/routeRisk.service.ts), [src/services/threatFusion.service.ts](src/services/threatFusion.service.ts), [src/utils/geospatial.ts](src/utils/geospatial.ts) |
| **Data Erasure & Privacy Hardening** | **Implemented & Rule-Tested**: 48-hour queued deletion pipeline (`DataErasureService`), `firestore.rules` (excluding `isModerator()` from safety sessions/contacts), and `storage.rules` owner-only private evidence bucket verified on emulators (`tests/firebase-policy.test.mjs`). | [src/services/dataErasure.service.ts](src/services/dataErasure.service.ts), [firestore.rules](firestore.rules), [storage.rules](storage.rules) |
| **Multilingual Voice, Aadhaar, 112/Police & Carrier Gateways** | **Planned / Scripted / Approval Required**: `/api/v1/ai/transcribe` returns a clearly labelled `simulated_speech_engine` output; ElevenLabs key is optional/unverified; Aadhaar eKYC shows explicit provider-approval notice; no live 112 police dispatch is claimed or executed. | [src/services/ai.service.ts](src/services/ai.service.ts), [IdentityVerificationNotice.tsx](frontend/web/src/pages/public/IdentityVerificationNotice.tsx) |

---

## Technical Stack (Verified from Manifests & Lockfiles)

- **Frontend (Product SPA — `frontend/web`):** React `19.1.0`, TypeScript `5.8.3`, Vite `6.3.5`, Tailwind CSS `4.1.7`, React Router `7.6.0`, TanStack Query `5.76.1`, Three.js `0.187.0` + CSS 3D tilt, Recharts `3.1.2`, Leaflet `1.9.4` + React Leaflet `5.0.0`, Google Maps JS SDK dynamic loader (`src/lib/gmaps.ts`), Motion `12.12.1`, GSAP `3.15.1`, Radix UI, Lucide icons, Zod `4.6.7`.
- **Frontend (Isolated Prototype Dashboard — `frontend/dashboard` & `public/prototype`):** Modular vanilla ES modules bundled via `esbuild` (`public/prototype/workspace.js`) + accessible semantic HTML/CSS.
- **Backend (`src/`):** Node.js `>=22.19.0` (tested on Node `24+`), Express `4.21.2`, TypeScript `5.7.2`, Helmet `8.0.0` (strict CSP), `express-rate-limit` `7.5.0`, `sharp` `0.35.6`, `zod` `4.6.7`, `@google/generative-ai` `0.24.0`.
- **Data & Auth Layer:** Firebase Admin SDK `14.5.1`, Firebase Client SDK `11.6.1`, Cloud Firestore (`firestore.rules`, `firestore.indexes.json`), Cloud Storage (`storage.rules`), plus process-memory or dedicated-project transactional `FirestoreWorkspaceStore` for the isolated sandbox.
- **Verification Tooling:** Jest `29.7.0` + `ts-jest` + `supertest`, Playwright `1.65.1` + `@axe-core/playwright` `4.14.1`, `@firebase/rules-unit-testing` `6.0.0` + Firebase Emulators (`Java 21+`), Ajv `8.20.0`, `@apidevtools/swagger-parser` `13.1.0`, Lighthouse `13.6.0`.

---

## Key Engineering Differentiators (Backed by Code)

1. **Deterministic Safety Engine Decoupled from LLM Reasoning:** Gemini ([src/prototype/gemini.ts](src/prototype/gemini.ts)) operates strictly as an untrusted-input civic report drafter with zero tool calling or dispatch authority. Alert triggers, contact visibility, check-in deadlines, and report state transitions run through deterministic Zod-validated state machines ([src/prototype/workspace.ts](src/prototype/workspace.ts), [src/modules/emergency/emergency.service.ts](src/modules/emergency/emergency.service.ts)).
2. **Epistemic Humility ("Unknown" Over False "Safe"):** Both route evaluation ([src/services/threatFusion.service.ts](src/services/threatFusion.service.ts)) and sandbox route comparisons ([frontend/dashboard/routes.mjs](frontend/dashboard/routes.mjs)) enforce data-coverage and expiry gating (`dataCoverage < 0.3` returns `UNKNOWN`, `threatScore: -1`), preventing sparse data from misrepresenting danger as safety.
3. **Closed-Loop Five-Role Civic Verification:** Submissions cannot self-resolve; they traverse independent roles (`resident` → `reviewer` → `neighbour` → `officer` → independent `reviewer` closure or reopen) enforced server-side with `requestId` idempotency.
4. **Defense-in-Depth Image & Coordinate Privacy:** Uploaded civic images are decoded, stripped of EXIF metadata (including embedded GPS), and re-encoded as `<=1280px` JPEG via `sharp` before reaching Gemini. Threat queries quantize coordinates to 3 decimals (~110m grid via `quantizeCoordinates`).
5. **Dual-Engine Interactive Map + 3D Continuity UX:** Users switch seamlessly between **OpenStreetMap/Leaflet**, **Google Maps SDK** (runtime loader with auth-failure & CSP compliance), and an interactive **Three.js 3D Orbit** visualization (`Hero3DMobilityScene.tsx`), with manual/local fallbacks when API keys are unconfigured.

---

## Quick Start

### Prerequisites
- **Node.js `22.19+` / `24.12+` & npm**
- **Java `21+`** (required for local Firebase Auth, Firestore & Storage Emulators in `npm run dev` and `npm run test:security`)

### Option 1: Isolated Public Civic Sandbox (Zero External Credentials Needed)
```sh
npm ci
npm run build
npm run start:prototype
```
Open **`http://localhost:8080/prototype`** (sandbox workspace) and **`http://localhost:8080/evaluation`** (public evidence portal).

### Option 2: Complete Full-Stack Experience (React 19 Web App + Express API + Seeded Firebase Emulators)
```sh
npm ci
npm --prefix frontend/web ci
npm run build:all
npm run dev
```
- **React Consumer & Institutional Website:** `http://localhost:5173/` (landing, auth, dashboards, `/demo`, `/evaluation`, `/docs`)
- **Express Backend + Built SPA:** `http://127.0.0.1:8082/`
- **Seeded Demo Accounts on `/login`:** Click **Demo Commuter** (`Aarohi Deshmukh`) or **Demo Civic Steward** (`Kiran Joshi`), or navigate directly to `/demo`.

### Environment Configuration
Copy [`.env.example`](.env.example) to `.env` for backend overrides (`PORT`, `GEMINI_API_KEY`, `PROTOTYPE_GEMINI_MODEL`, `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_BROWSER_KEY`, `PROTOTYPE_FIRESTORE_PROJECT`, `PUBLIC_BASE_URL`) and [`frontend/web/.env.example`](frontend/web/.env.example) to `frontend/web/.env.local` for Vite (`VITE_API_BASE_URL`, `VITE_FIREBASE_*`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_PUBLIC_SITE_URL`). Never place server secrets inside `VITE_*` variables.

### Verification Commands
```sh
npm run lint
npx tsc --noEmit -p frontend/web/tsconfig.json --noUnusedLocals
npm run typecheck
npm run typecheck:web
npm run verify:docs
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm run test:e2e:web           # React SPA Sentinel E2E + Axe WCAG AA audit
npm run test:accessibility
npm run test:security          # Uses Java 21+ & Firebase Emulators on ports 8180/9299
npm run test:performance       # Lighthouse local Chromium lab audit across /, /demo, /evaluation, /prototype
npm run eval:ai                # Live Gemini SafetyBench (reports blocked if API key absent)
npm run test:web               # Full React SPA + Firebase Emulator browser suite (requires running npm run dev)
```

---

## Deployment Targets

Nirbhaya supports three independent deployment paths without altering core architecture:

1. **Unified Multi-Service Vercel Project (`vercel.json` at root):** Serves React 19 Vite SPA (`/`, `/demo`, `/evaluation`, `/docs`) alongside the Express backend (`/api/*`, `/health`, `/llms.txt`) under `https://nirbhaya-ebon.vercel.app/`. See [docs/VERCEL_DEPLOYMENT_GUIDE.md](docs/VERCEL_DEPLOYMENT_GUIDE.md).
2. **Standalone Sandbox Container on Cloud Run (`dist/prototype/server.js`):** Build with [Dockerfile](Dockerfile) (`npm run build` + `src/prototype/server.ts`). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
3. **Full Firebase Cloud Functions Gen 2 (`asia-south1`) + Security Rules:** Configured via [firebase.json](firebase.json), [firestore.rules](firestore.rules), and [storage.rules](storage.rules). See [docs/STAGING_DEPLOYMENT_GUIDE.md](docs/STAGING_DEPLOYMENT_GUIDE.md).

---

## Prior Work, Team & License Disclosure

- **Prior-Work Status:** Nirbhaya builds upon pre-event backend/PWA work originally recorded in Git commit `032e4323ee124f00a81c41e6f77ff9e694262d68` and extended on December 1–2, 2026 IST with the isolated sandbox, SafetyBench framework, React 19 SPA, Three.js 3D hero, Google Maps SDK switcher, and evidence automation. Any competition entry must adhere to organizer prior-work disclosure rules ([docs/PRIOR_WORK.md](docs/PRIOR_WORK.md)).
- **License:** Currently **`UNLICENSED`** (proprietary/all rights reserved pending maintainer open-source license selection; see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).
- **Attribution:** Conceptual architecture and prior repository authored by Nirbhaya project maintainers; prototype workflows, React SPA redevelopment, verification automation, and evidence documentation co-developed with AI engineering assistance (see Git history and [CONTRIBUTING.md](CONTRIBUTING.md)).
