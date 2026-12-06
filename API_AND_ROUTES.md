# Nirbhaya — API Contracts & Application Routes

Nirbhaya exposes two separated runtime surfaces in one repository:
1. **Isolated Public Civic Sandbox** (`/api/prototype/*`, `/prototype`, `/demo`, `/evaluation`): Uses an opaque `nirbhaya_sandbox` `HttpOnly` cookie and switchable synthetic actors for reproducible demos without accounts.
2. **Full Product React SPA & Firebase Backend** (`/api/v1/*`, `/api/system/*`, `/`, `/dashboard/*`, `/institution/*`): Uses Firebase Auth JWT Bearer tokens, RBAC middleware (`user`, `moderator`, `civic_agent`, `admin`), and Firestore/Storage Security Rules.

Canonical machine-readable specs live in [openapi.json](openapi.json), [docs/openapi.json](docs/openapi.json), and [docs/prototype.openapi.json](docs/prototype.openapi.json).

---

## 1. Frontend Routes (`frontend/web/src/App.tsx` & Sandbox)

### Public & Authentication Routes
| URL Path | Purpose | Role / Auth Required | Primary Component | Backend Dependency | Status |
| --- | --- | --- | --- | --- | --- |
| `/` | Public Nirbhaya landing page with 3D hero scene, consent simulator, and live corridor previews | None (Public) | `LandingPage` | Optional `/api/system/status` | **Implemented & Browser-Tested** |
| `/about`, `/features`, `/community/about`, `/institutions`, `/resources` | Public overview, capability breakdown, ethics/privacy commitments, institutional overview | None (Public) | `PublicInfoPages` | None | **Implemented & Browser-Tested** |
| `/community` | Public browse view of moderated community discussions | None / Optional Auth | `CommunityPage` | `/api/v1/communities`, `/api/v1/posts` | **Implemented (Emulator Tested)** |
| `/demo` | Interactive React civic accountability & journey sandbox | Cookie session (`nirbhaya_sandbox`) | `DemoSandboxPage` | `/api/prototype/*` | **Verified (Playwright + Axe)** |
| `/evaluation` | Live diagnostics, Recharts distributions, 24 canonical features & recorded test ledger | None (Public) | `EvaluationPortalPage` | `/api/system/status`, `/evidence/*` | **Verified (Playwright + API)** |
| `/roadmap` | Public P0–P2 delivery milestones | None (Public) | `RoadmapPage` | Static + manifest | **Implemented** |
| `/docs`, `/docs/:topic` | Web-accessible documentation portal | None (Public) | `DocsPortalPage` | Public text/docs metadata | **Implemented** |
| `/login`, `/register`, `/onboarding` | Email/Google Firebase Auth, demo sign-in buttons, Aadhaar disclosure notice, profile setup | Unauthenticated / New User | `AuthPages`, `OnboardingPage` | Firebase Auth, `/api/v1/users/profile` | **Implemented (Emulator Tested)** |
| `:8080/prototype`, `:8080/dashboard` | Standalone zero-React civic reporting workbench | Cookie session (`nirbhaya_sandbox`) | `public/prototype/index.html` + `workspace.mjs` | `/api/prototype/*` | **Verified (13 Playwright Specs)** |

### Consumer Dashboard Routes (`/dashboard/*` — Authenticated `user`)
| URL Path | Purpose | Main Component | Primary Backend Endpoints | Status |
| --- | --- | --- | --- | --- |
| `/dashboard` | Consumer overview: active journey status, trusted circle readiness, personal stats | `DashboardHomePage` | `/api/v1/users/me`, `/api/v1/safety/sessions/active`, `/api/v1/contacts` | **Implemented (Emulator Tested)** |
| `/dashboard/explore` | Interactive Pune map (OpenStreetMap, Google Maps SDK, 3D Orbit), radar factor chart, nearby opt-in amenities | `ExploreMapPage` (`PuneSafetyMap`, `GoogleSafetyMap`, `NearbyWorkspace`) | `/api/system/maps-config`, `/api/v1/maps/*`, `/api/v1/threat/nearby` | **Implemented (Browser Tested)** |
| `/dashboard/journeys`, `/dashboard/safety-circles`, `/dashboard/emergency`, `/dashboard/device-continuity` | Start journeys, configure friends/parents presets, check-ins, heartbeat continuity, dialer/SMS handoffs | `MobilityAndSafetyPages` | `/api/v1/safety/sessions/*`, `/api/v1/contacts`, `/api/v1/circles`, `/api/v1/sos` | **Partial / Simulated Transports** |
| `/dashboard/community`, `/dashboard/commute-pods`, `/dashboard/events`, `/dashboard/messages` | Forums, posts/upvotes, travel pods, walking event scheduler with OSM links, direct chat & simulated voice room | `CommunityModulesPages` | `/api/v1/communities`, `/api/v1/posts`, `/api/v1/events`, `/api/v1/pods`, `/api/v1/conversations`, `/api/v1/messages` | **Partial (Emulator Tested)** |
| `/dashboard/trust`, `/dashboard/referrals`, `/dashboard/contributions` | Peer vouching, referral web-of-trust graph, contribution metrics | `TrustAndImpactPages` | `/api/v1/trust/summary`, `/api/v1/trust/vouch`, `/api/v1/trust/referrals` | **Implemented (Emulator Tested)** |
| `/dashboard/voice`, `/dashboard/reports`, `/dashboard/vault`, `/dashboard/help`, `/dashboard/settings` | AI structuring, civic barrier reports, owner-only evidence vault, helpline directory, account/erasure preferences | `AiCivicAndPrivacyPages` | `/api/v1/ai/*`, `/api/v1/reports`, `/api/v1/evidence`, `/api/v1/users/me` | **Partial / Provider Gated** |

### Institutional Portal Routes (`/institution/*` — Authenticated `civic_agent` / `admin`)
| URL Path | Purpose | Main Component | Backend Dependency | Status |
| --- | --- | --- | --- | --- |
| `/institution/dashboard`, `/institution/cases`, `/institution/analytics`, `/institution/map`, `/institution/impact` | Ward KPI summary, case queue (`CIVIC-*`), turnaround charts, corridor map, impact ledger | `InstitutionPages` | `/api/v1/civic/dashboard`, `/api/v1/civic/cases`, `/api/v1/pilot/*` | **Implemented (Demo Steward Tested)** |

---

## 2. Sandbox & System Endpoints (`/api/prototype/*`, `/api/system/*`)

Base paths: `/api/prototype` (isolated sandbox) and `/api` (health/system config). Source: [src/prototype/routes.ts](src/prototype/routes.ts) & [src/app.ts](src/app.ts).

| Method | Path | Auth / Role | Request / Schema | Success Response & Status | Validation & Error Codes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | None | `200` `{ success: true, data: { status: "healthy" } }` | Always JSON (`src/app.ts`) |
| `GET` | `/api/health` | Public | None | `200` `{ status: "ok" }` | Process liveness probe |
| `GET` | `/api/ready` | Public | None | `200` `{ status: "ready" }` | `503` if configured store ping times out (`2000ms`) |
| `GET` | `/api/system/status` | Public | None | `200` Live API, Firestore (`4000ms` probe), emulator mode, `geminiConfigured`, `elevenLabsConfigured`, `buildCommit` | Never leaks secrets |
| `GET` | `/api/system/maps-config` | Public | None | `200` `{ serverRoutesApiConfigured, googleMapsBrowserKey, defaultCenter, defaultZoom, libraries, fallbackProvider }` | Never returns `GOOGLE_MAPS_API_KEY` |
| `GET` | `/api/prototype/state` | Public (issues `nirbhaya_sandbox` cookie) | None | `200` Role-filtered `Workspace` + `actors` + `aiAvailable` | `429`, `503` store at capacity (`500` max in memory) |
| `POST` | `/api/prototype/actor` | Cookie (`all`) | `{ actor }` (`actorSchema`) | `200` Updated role view | `400`, `401`, `403` cross-site, `415` non-JSON |
| `POST` | `/api/prototype/reset` | Cookie (`all`) | `{}` (empty object) | `200` Clean workspace reset to `resident` | `400`, `401` |
| `POST` | `/api/prototype/draft` | Cookie (`resident`) | `draftRequestSchema` (`description`, `locale`, optional base64 `image`) | `200` `{ draft, model }` | `10 req/min` limiter; `sharp` image check (`400`); `413` (`>2MB`); `502` unusable AI; `503` Gemini unconfigured |
| `POST` | `/api/prototype/reports` | Cookie (`resident`) | `submissionSchema` (`requestId` UUID, `segment`, `locale`, `retentionHours`, `category`, `summary`, `observation`, `unknowns`) | `200` Updated workspace (`idempotent` on `requestId`) | `400`, `403` wrong actor, `409` max 20 reports |
| `POST` | `/api/prototype/reports/:id/action` | Cookie (`reviewer` / `neighbour` / `officer`) | `reportActionSchema` (`action`, optional `note` >=8 chars) | `200` Transitioned workspace | `403` role mismatch, `404` missing/expired, `409` invalid transition |
| `DELETE` | `/api/prototype/reports/:id` | Cookie (`resident`) | Path UUID `:id` | `200` Updated workspace with report removed | `403`, `400` invalid UUID |
| `POST` | `/api/prototype/simulate-report-expiry` | Cookie (`resident`) | `{}` | `200` Advances simulated report clock `+2h1s` | `403` non-resident |
| `POST` | `/api/prototype/journey` | Cookie (`resident`) | `journeyStartSchema` (`shareWithFriend`, `shareRedWithParent`) | `200` Active journey started | `409` if journey already active |
| `POST` | `/api/prototype/journey/action` | Cookie (`resident`, `friend`, `parent`) | `journeyActionSchema` (`action`, `requestId` UUID) | `200` State-updated / recipient-acknowledged workspace | `403` unauthorized recipient or revoked access, `404` no journey, `409` expired/ended |
| `POST` / `DELETE` | `/api/prototype/private-note` | Cookie (`resident`) | `privateNoteSchema` (`text` 5..500 chars) on POST | `200` Commuter-only note saved/deleted | `403` non-resident |

### Synthetic Example Request & Response (`POST /api/prototype/reports`)
Request:
```json
{
  "requestId": "f0635a52-6f4b-4004-8011-75e7b6a0c50e",
  "locale": "en",
  "segment": "station_approach",
  "category": "broken_footpath",
  "summary": "Uneven footpath slab outside west metro gate.",
  "observation": "Lifted slab edge along pedestrian path.",
  "unknowns": ["Accessibility detour clearance"],
  "retentionHours": 1
}
```
Response (`200 OK`): Returns role-scoped `Workspace` JSON (`actor`, `reports`, `journey`, `analytics: null` for `resident`, `privateNote`). Errors follow `{ "error": "...", "fields": [...] }` with `Cache-Control: no-store`.

---

## 3. Authenticated Product Backend Endpoints (`/api/v1/*`)

Base path: `/api/v1`. Protected endpoints verify Firebase Auth ID tokens (`Authorization: Bearer <token>`) and enforce zero-trust `req.user.uid` ownership. Source: [src/app.ts](src/app.ts), [src/modules/](src/modules/), [docs/openapi.json](docs/openapi.json).

| Domain Router | Method & Path (relative to `/api/v1`) | Purpose & Auth | Validation / Source |
| --- | --- | --- | --- |
| **Users (`auth.routes.ts`)** | `POST /users/profile`, `GET /users/me`, `PATCH /users/me`, `DELETE /users/me`, `GET /users/me/deletion-status`, `POST /users/block`, `POST /users/report` | Create/manage owner profile (`roles` pinned to `['user']`), trigger 48h `DataErasureService` deletion job, block/report users (`authenticate`) | `auth.validator.ts`, `users` & `deletionJobs` Firestore |
| **Contacts (`contacts.routes.ts`)** | `POST /contacts`, `GET /contacts`, `DELETE /contacts/:id`, `POST /circles`, `GET /circles`, `PATCH /privacy/preferences` | Manage trusted guardians, circles, and consent presets (`authenticate`; strictly owner-scoped) | `contacts.validator.ts`, `trustedContacts` / `trustedCircles` |
| **Safety & SOS (`emergency.routes.ts`)** | `GET /safety/sessions/active`, `POST /safety/sessions`, `POST /safety/sessions/:id/heartbeat`, `POST /safety/sessions/:id/checkin`, `POST /safety/sessions/:id/shutdown`, `POST /safety/sessions/:id/end`, `POST /safety/escalate` (`admin`), `GET /sos`, `POST /sos` (`strictRateLimiter`), `GET /sos/:id`, `POST /sos/:id/acknowledge`, `POST /sos/:id/cancel` | Deterministic journey telemetry, explicit PWA background notice, missed check-in escalation, idempotent SOS triggers & status (`REQUEST_ACCEPTED` → `PROVIDER_ACCEPTED` → `DEVICE_ACKNOWLEDGED`), zero unverified police dispatch | `emergency.validator.ts`, `safetySessions` / `emergencyAlerts` |
| **Community & Trust (`community.routes.ts`)** | `POST/GET /communities`, `POST /communities/:id/join`, `POST/GET /posts`, `GET /posts/:id`, `POST/GET /posts/:id/comments`, `POST /posts/:id/vote`, `GET/POST /events`, `POST /events/:id/register`, `GET/POST /pods`, `POST /pods/:id/join`, `GET /trust/summary`, `POST /trust/vouch`, `POST /trust/referrals` | Moderated forums, upvotes, safety events, commute pods, vouching & referrals (`GET` lists public/auth-aware; mutations require `authenticate`) | `community.validator.ts`, `communities`, `posts`, `events`, `pods` |
| **Messaging (`messaging.routes.ts`)** | `POST /conversations`, `GET /conversations`, `POST /messages`, `GET /conversations/:id/messages` | Participant-authorized 1-on-1 conversations & direct messages (`authenticate`, client direct writes denied in Firestore Rules) | `messaging.validator.ts`, `conversations`, `messages` |
| **Reports, Vault & Civic (`reports.routes.ts`)** | `POST /reports`, `GET /reports`, `GET /reports/:id`, `POST /reports/:id/verify`, `POST/GET /evidence`, `GET/DELETE /evidence/:id`, `GET /civic/dashboard`, `POST /civic/cases`, `PATCH /civic/cases/:id` (`civic_agent` / `admin`), `GET /notifications`, `PATCH /notifications/:id/read` | Infrastructure hazard submission/corroboration, owner-only `privateEvidence` vault metadata, civic agency case dashboard, inbox notifications | `reports.validator.ts`, `infrastructureReports`, `civicCases`, `privateEvidence` |
| **Maps & Helplines (`maps.routes.ts`)** | `GET /maps/nearby`, `GET /maps/routes`, `GET /maps/assistance-points` | Nearby verified assistance centers, route comparisons with immutable advisory disclaimer (`authenticate`) | `maps.validator.ts`, `maps.service.ts` |
| **Multilingual AI (`ai.routes.ts`)** | `POST /ai/translate`, `POST /ai/moderate`, `POST /ai/structure-report`, `POST /ai/transcribe` (scripted) | Prior-work Gemini + dictionary/keyword fallbacks in EN/HI/MR (`authenticate`); `/ai/transcribe` returns simulated output | `ai.validator.ts`, `ai.service.ts` |
| **Threat Engine (`threat.routes.ts`)** | `POST /threat/assess`, `GET /threat/nearby`, `POST /threat/routes`, `GET /threat/alerts` (`optionalAuthenticate`), `GET/PATCH /threat/alert-preferences`, `POST /threat/alerts/:id/dismiss`, `POST /threat/alerts/:id/feedback`, `POST /threat/feedback`, `GET /threat/model-info`, `GET /threat/benchmark-summary`, `POST /threat/ingest`, `GET /threat/quarantine`, `GET /threat/ingestion-logs` (`admin`) | 4-model weighted threat fusion (`ThreatFusionEngine`), `< 0.3` coverage `UNKNOWN` gating, quantized nearby search, admin ingestion quarantine | `threat.validator.ts`, `threatFusion.service.ts`, `threatAssessment.service.ts` |
| **Pilot Analytics (`pilot.routes.ts`)** | `POST /pilot/participants/register`, `GET /pilot/areas`, `GET /pilot/overview` (`admin`), `GET /pilot/model-monitor` (`admin`) | Consent-recorded Pune corridor enrollment and admin telemetry distinguishing operational vs static reference sets | `pilotPlatform.service.ts` |

---

## 4. Public Discoverability Endpoints

Exposed statically in [frontend/web/discoverability.ts](frontend/web/discoverability.ts) and dynamically in [src/prototype/routes.ts](src/prototype/routes.ts):
- `GET /llms.txt` and `GET /.well-known/llms.txt` (`text/plain; charset=utf-8`): Concise LLM-readable documentation index and differentiators.
- `GET /llms-full.txt` and `GET /.well-known/llms-full.txt` (`text/plain; charset=utf-8`): Consolidated single-file project reference.
- `GET /robot.md` and `GET /ROBOT.md` (`text/plain; charset=utf-8`): Factual crawler navigation guide (`ROBOT.md`).
- `GET /ai.txt` and `GET /.well-known/ai.txt` (`text/plain; charset=utf-8`): AI evaluator allowances, non-inference policies, and protected route exclusions (`ai.txt`).
- `GET /humans.txt` (`text/plain; charset=utf-8`): Maintainers, prior-work attribution, AI-assistance disclosure, stack, and standards (`humans.txt`).
- `GET /.well-known/security.txt` and `GET /security.txt` (`text/plain; charset=utf-8`): RFC 9116 security contact and policy metadata.
- `GET /robots.txt` (`text/plain; charset=utf-8`): Cooperative crawler rules excluding `/api/`, `/dashboard`, `/institution/`, `/login`, `/register`, `/prototype`, `/demo`.
- `GET /evidence-summary.md` (`text/plain; charset=utf-8`): Evaluation walkthrough brief.
- `GET /project-manifest.json`, `GET /openapi.json`, `GET /evidence/features.json`, `GET /evidence/evaluation.json`, and `GET /evidence/project.json` (`application/json`): Machine-readable manifest, OpenAPI contract, and recorded evaluation data (`frontend/web/discoverability.ts` & sandbox `/evidence/*`).
- `GET /sitemap.xml` (`application/xml` on public origin when `VITE_PUBLIC_SITE_URL` / `PUBLIC_BASE_URL` is configured; returns HTTP 404 unconfigured notice on unconfigured standalone server).

---

## 5. Planned vs Implemented Distinction

- **Implemented & Executable:** All `/api/prototype/*`, `/api/system/*`, and `/api/v1/*` routes documented in Sections 2 and 3 exist in `src/` and compile cleanly (`npm run typecheck`).
- **Planned / Approval-Gated:** Live `ElevenLabs` streaming speech-to-text, Aadhaar UIDAI eKYC verification endpoints, telecom carrier SS7/tower pings, and direct state `112` police CAD webhooks are **not** implemented endpoints and are omitted from executable API tables.
