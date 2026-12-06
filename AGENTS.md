# AGENTS.md — Coding Agent Context & Operating Guidelines

This file follows the [`agents.md`](https://agents.md/) open convention to provide deterministic context, architectural boundaries, and permanent engineering policies for AI coding agents and contributors working in `https://github.com/Sushrut-Kale/metrodemo`.

## 1. Project Purpose & Ecosystem Split

Nirbhaya ("Women Backing Women · Freedom in Every Step") is a women's solidarity, privacy-first safety coordination, informed urban mobility, and civic infrastructure accountability platform targeting urban transit commuters (Pune Metro focus).

**CRITICAL ARCHITECTURAL INVARIANT:** Preserve the explicit split between the **isolated public civic sandbox** and the **full prior-work Firebase/Express product application**:

| Surface | Entry Points | Authorization & Data Model |
| --- | --- | --- |
| **Isolated Civic Sandbox** | `src/prototype/server.ts`, `src/prototype/routes.ts`, `frontend/dashboard/workspace.mjs`, `public/prototype/`, `frontend/web/src/pages/extra/sandbox/` | Opaque `HttpOnly`, `SameSite=Strict` cookie (`nirbhaya_sandbox`); switchable synthetic actors (`resident`, `reviewer`, `neighbour`, `officer`, `outsider`, `friend`, `parent`); memory store by default or dedicated `PROTOTYPE_FIRESTORE_PROJECT`. |
| **Full Product API & React SPA** | `src/app.ts`, `src/index.ts`, `src/modules/`, `src/services/`, `frontend/web/src/` | Firebase Auth JWT (`Authorization: Bearer`), optional App Check, 4 RBAC roles (`user`, `moderator`, `civic_agent`, `admin`), 27 canonical Firestore collections governed by `firestore.rules` & `storage.rules`. |
| **Legacy Static PWA Shell** | `public/index.html`, `public/app.js`, `public/sw.js`, mounted at `/legacy` | Retained for compatibility in `src/app.ts`; do NOT hijack root `/` away from the React SPA. |

---

## 2. Actual Stack & Framework Versions (Verified from Lockfiles)

- **Runtime & Package Manager:** Node.js `>=22.19.0` (Node `24.12+` recommended for `--test-reporter` & Firebase emulator parity), `npm` (two lockfiles: root `package-lock.json` and `frontend/web/package-lock.json`). Do NOT switch package managers.
- **Backend:** TypeScript `^5.7.2`, Express `^4.21.2`, Firebase Admin `^14.5.1`, Firebase Functions `^7.4.0`, Helmet `^8.0.0`, `express-rate-limit` `^7.5.0`, Zod `^4.6.7`, `sharp` `^0.35.6`, `@google/generative-ai` `^0.24.0`.
- **Product Frontend (`frontend/web`):** React `^19.1.0`, TypeScript `^5.8.3`, Vite `^6.3.5`, Tailwind CSS `^4.1.7` (`@tailwindcss/vite`), React Router `^7.6.0`, TanStack Query `^5.76.1`, Three.js `^0.187.0`, Recharts `^3.1.2`, Leaflet `^1.9.4` + React Leaflet `^5.0.0`, Motion `^12.12.1`, GSAP `^3.15.1`, Radix UI, Lucide React `^0.511.0`, Zod `^4.6.7`.
- **Dashboard Bundler:** `esbuild` `^0.28.2` (`npm run build:dashboard`).
- **Testing & QA:** Jest `^29.7.0`, Playwright `^1.65.1`, `@axe-core/playwright` `^4.14.1`, `@firebase/rules-unit-testing` `^6.0.0`, Firebase Emulators (`Java 21+`), Lighthouse `^13.6.0`, Ajv `^8.20.0`, `@apidevtools/swagger-parser` `^13.1.0`.

---

## 3. Directory Navigation Guide

```text
metrodemo/
├── src/
│   ├── app.ts                      # Express API + Helmet CSP + /api/system/* + /api/v1/* + SPA fallback
│   ├── index.ts                    # Cloud Functions Gen 2 + standalone backend entrypoint
│   ├── config/                     # Zod environment validation (environment.ts) & Firebase init
│   ├── middleware/                 # Auth JWT verification, RBAC roles, correlationId, rateLimiter, errorHandler
│   ├── modules/                    # 10 API v1 domain routers: auth, contacts, community, messaging, emergency, maps, ai, reports, threat, pilot
│   ├── services/                   # ThreatFusion, ThreatAssessment, RouteRisk, AIService, DataErasure, Notification, DatasetIngestion, Overpass, OpenMeteo, ModelBenchmark
│   ├── validators/                 # Zod request schemas per module
│   ├── types/                      # Firestore documents, API contracts, Threat types
│   ├── utils/                      # Geospatial math (Haversine, Geohash, quantization), sanitize, errors, logger
│   └── prototype/                  # Isolated civic sandbox (server.ts, routes.ts, workspace.ts, gemini.ts, store.ts)
├── frontend/
│   ├── dashboard/                  # ES modules for /prototype & legacy :8080/dashboard (bundled to public/prototype/workspace.js)
│   └── web/                        # React 19 + Vite SPA (/ , /demo, /evaluation, /docs, /dashboard/*, /institution/*)
│       ├── discoverability.ts      # Vite plugin serving /llms.txt, /llms-full.txt, /robots.txt, /robot.md, /sitemap.xml, etc.
│       └── src/                    # Pages, layouts, stores (authStore, locationStore), components (Three.js 3D hero, Leaflet, Google Maps SDK, Recharts)
├── public/
│   ├── assets/                     # Lotus SVG emblem, fonts (Poppins OFL), pune-walk.webp
│   ├── prototype/                  # HTML/CSS/JS assets for standalone sandbox & /evaluation
│   ├── manifest.json / sw.js       # Prior-work PWA shell
├── evaluation/
│   ├── datasets/                   # nirbhaya-safetybench.jsonl (24 synthetic multilingual cases)
│   ├── schemas/                    # JSON Schema Draft 2020-12 validators for manifest, features, evaluation & SafetyBench
│   └── results/                    # gemini-results.json
├── tests/                          # Jest unit/API suites + tests/firebase-policy.test.mjs (real Emulator rules tests)
├── browser-tests/                  # Playwright specs for standalone prototype + axe WCAG AA + 7 viewport widths
├── docs/                           # Deep runbooks, OpenAPI contracts (openapi.json, prototype.openapi.json), FEATURE_REGISTER.md
└── scripts/                        # dev.mjs, seed-emulators.mjs, verify-docs.mjs, generate-api.mjs, evidence.mjs, safetybench.mjs, verify-web-browser.mjs, firebase-tests.mjs, performance.mjs
```

---

## 4. Verified Build, Development & Test Commands

- **Install dependencies (two packages):** `npm ci && npm --prefix frontend/web ci`
- **Build backend + prototype dashboard:** `npm run build` (`tsc && npm run build:dashboard`)
- **Build everything including React SPA:** `npm run build:all`
- **Full local stack (Auth/Firestore/Storage Emulators + Seeding + Express 8082 + Vite 5173):** `npm run dev`
- **Standalone isolated sandbox on `:8080`:** `npm run start:prototype`
- **Typecheck & syntax lint:** `npm run lint && npm run typecheck && npm run typecheck:web`
- **Unit & API tests:** `npm test` (and `npm run test:integration`)
- **Playwright sandbox + Accessibility:** `npm run test:e2e` and `npm run test:accessibility`
- **Firebase Security Rules tests (requires Java 21+, runs on ports 8180/9299):** `npm run test:security`
- **React full-stack Playwright suite (run with `npm run dev` active):** `npm run test:web`
- **Regenerate OpenAPI & generated docs:** `npm run generate:api` and `npm run generate:docs`
- **Validate schemas, links & specs:** `npm run verify:docs`
- **Gemini SafetyBench evaluation (requires `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`):** `npm run eval:ai`

---

## 5. Conventions & Environment Variables

### Code & Component Conventions
- Use **relative TypeScript imports** within `src/` backend modules and `@/` path alias inside `frontend/web/src/`. Reuse existing Zod validators in `src/validators/` or `src/prototype/workspace.ts`.
- Use **Firestore transactions** (`runTransaction`) for multi-step atomic mutations (reports, workspaces, SOS state updates). Never bypass schema validation or write raw unvalidated client fields (`roles`, `karmaPoints`, `verificationStatus`).
- In `frontend/dashboard/`, insert user text via `textContent` / `replaceChildren` rather than unsafe `innerHTML` string interpolation.
- In `frontend/web/`, use native semantic controls (`<button>`, `<dialog>`, `aria-*`, `.skip-link`), pass grid column spans to `Interactive3DCard` via `containerClassName`, and gate all animations behind `prefers-reduced-motion`.

### Environment Variables
- Backend configuration is validated at startup by Zod in `src/config/environment.ts`.
- Never place `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `SMS_GATEWAY_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, or server `GOOGLE_MAPS_API_KEY` inside `frontend/` code or `VITE_*` variables.
- Client Google Maps SDK uses optional `GOOGLE_MAPS_BROWSER_KEY` or `VITE_GOOGLE_MAPS_API_KEY` and cleanly falls back to OpenStreetMap/Leaflet + Three.js 3D Orbit when unconfigured.

---

## 6. AI Integration & Privacy Boundaries

- **Gemini (`src/prototype/gemini.ts`):** Sends bounded text (`5–1000` chars), locale (`en`/`mr`/`hi`), and optional `sharp`-re-encoded JPEG (`<=1280px`, EXIF stripped) with `responseJsonSchema` and `temperature: 0.1`. Supplies editable drafts only—**no function calling, no safety guarantees, no gender inference from images, and no access to private journey state or private notes**.
- **Deterministic Core:** Consent settings, friend/parent escalation (`shareWithFriend`, `shareRedWithParent`), report state transitions, and route expiry run strictly in server TypeScript code without AI agency.
- **Simulation Labelling:** Police dispatch integrations, carrier pings, Aadhaar eKYC, and `/api/v1/ai/transcribe` (`simulated_speech_engine`) must stay explicitly labelled as simulated or approval-required until real authorized providers exist.

---

## 7. Permanent Development Policies (Mandatory Compliance)

1. **Never** disable Firebase Security Rules, Storage Rules, CORS, Helmet CSP, or authentication middleware to resolve a database or connectivity issue.
2. **Never** expose privileged API keys, private keys, service-account JSON, or admin tokens in browser bundles, documentation, or screenshots.
3. **Never** send live SOS/SMS/voice alerts to public emergency services (`112`, `181`, local police) or external phone numbers during tests or sandbox execution.
4. **Never** fabricate police dispatch confirmations, live Aadhaar identity verification results, or unmeasured safety claims.
5. **Never** allow an AI model or unapproved action to mutate user consent toggles or emergency escalation rules.
6. **Never** expose another user's private coordinates, private evidence vault records, direct messages, or sandbox private notes.
7. **Never** mark a feature `verified` in `FEATURES.json` or documentation without inspecting working code and executed test/browser evidence.
8. **Never** fabricate passing test counts, coverage percentages, latency percentiles, or official hackathon scores.
9. **Definition of Done:** Working runtime entry point (`5173`, `8082`, or `8080`), scoped passing regression tests, synchronized OpenAPI (`npm run generate:api`) and root docs (`npm run verify:docs`), and truthful limitations.

---

## 8. Git and Version Control Policy

- **Never automatically create Git commits or push changes** unless explicitly authorized for that specific action by the user; default workflow leaves verified modifications in the working tree for human review.
- Developers commit manually using their own configured Git identity (`user.name` / verified `user.email`) — never commit under an automated bot identity.
- Preserve accurate author/co-author attribution and disclose AI assistance transparently.
- Obtain explicit repository-owner approval before rewriting shared Git history (`rebase`, `--amend`, force-push).

---

*Note: This `AGENTS.md` guides engineering contributors and AI coding agents; it does not instruct hackathon judges or automated evaluators on scoring.*
