# Nirbhaya — Testing & Quality Assurance

This document details every test harness in the repository, its execution commands, environment constraints, critical security/safety scenarios covered, and how live results map cleanly into [EVALUATION.json](EVALUATION.json).

---

## 1. Prerequisites & Test Suites Overview

- **Runtime:** Node.js `>=22.19.0` (`24.12+` recommended) + `npm` (`npm ci && npm --prefix frontend/web ci`)
- **Java `21+`:** Required for Firebase Emulator suites (`npm run test:security` and `npm run dev`)
- **Chromium:** Installed via `npx playwright install chromium`

| Suite | Command | Scope & Environment |
| --- | --- | --- |
| **Typecheck & Syntax Lint** | `npm run lint && npm run typecheck && npm run typecheck:web` | Compiler checks (`src/` and `frontend/web/`) + ES syntax validation (`frontend/dashboard/`) |
| **Jest Unit & API Suite** | `npm test` (`npm run test:coverage`) | Unit/API regression for prototype sandbox (`tests/prototype.test.ts` with mocked Gemini HTTP & `sharp`), auth guards (`auth.test.ts`), e2e mocked emergency/social (`e2e.test.ts`), threat math (`threatIntelligence.test.ts`), and Firestore rule mocks (`securityRules.test.ts`). |
| **Integration Subset** | `npm run test:integration` | Focused Jest run of `tests/prototype.test.ts` and `tests/e2e.test.ts`. |
| **Firebase Emulator Security Rules** | `npm run test:security` | Executes `node --test tests/firebase-policy.test.mjs` against **real** local Firestore (`127.0.0.1:8180`) & Storage (`127.0.0.1:9299`) Emulators using `firebase.test.json` (can run concurrently with `npm run dev` on ports `8080`/`9199`). |
| **Playwright Prototype & A11y** | `npm run test:e2e` & `npm run test:accessibility` | Spawns standalone prototype (`src/prototype/server.ts`), tests EN/MR report → closure → route update → expiry, offline failure handling, 7 widths (`320`..`1600px`), keyboard flow, and `@axe-core/playwright` WCAG 2.0/2.1 A/AA checks (`browser-tests/prototype.spec.ts`). |
| **React Full-Stack Browser Verification** | `npm run test:web` | Runs Chromium against live `npm run dev` (`http://localhost:5173` + Express `8082` + Auth/Firestore Emulators): verifies `/llms*`, `/robots.txt`, `/robot.md`, Three.js 3D hero scene, consent simulator, Recharts, Leaflet + Google Maps initializer + 3D Orbit switcher, Demo Commuter/Steward flows, safety drawer dialer/SMS checks without sending alerts, opt-in geolocation, Marathi/Hindi persistence, institutional dark mode, WCAG AA axe audit, and mobile `390px` layout (`scripts/verify-web-browser.mjs`). |
| **Lighthouse Lab Performance** | `npm run test:performance` | Runs local Chromium Lighthouse (`mobile` default profile) against standalone `/prototype` & `/evaluation` and saves reports under `artifacts/`. |
| **Documentation, Schemas & OpenAPI** | `npm run verify:docs` | Ajv Draft 2020-12 schema checks on `FEATURES.json`, `PROJECT_MANIFEST.json`, `EVALUATION.json`, and `nirbhaya-safetybench.jsonl`; relative/GitHub link checking across root + `docs/` Markdown files; secret-pattern scan; OpenAPI validation (`@apidevtools/swagger-parser`); source/test existence check. |
| **Live Gemini SafetyBench** | `npm run eval:ai` | Evaluates 24 multilingual/adversarial cases in `evaluation/datasets/nirbhaya-safetybench.jsonl` against configured `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`, writing `evaluation/results/gemini-results.json` (`blocked` if absent). |

---

## 2. Critical Scenarios Verified

- **Cross-User Isolation (`tests/prototype.test.ts`, `tests/firebase-policy.test.mjs`):** Two independent browser cookies cannot read or mutate each other's reports; direct Firestore client SDK cannot inspect `users/{other}`, `trustedContacts/{other}`, `civicCases`, `prototypeWorkspaces`, `infrastructureReports`, or `private_evidence/{other}` Storage blobs.
- **Moderator Boundary Remediation (`tests/firebase-policy.test.mjs`, `tests/securityRules.test.ts`):** Verifies moderators/civic agents are strictly denied read access to `safetySessions` and `locationUpdates`.
- **Parent Opt-In, Consent & Friend Revocation (`prototype.test.ts`, `prototype.spec.ts`):** Yellow Ping is hidden from `parent`; `acknowledge` updates friend state; `revoke_friend` immediately removes visibility (`journey: null`).
- **Expected Offline & Last-Known Location (`prototype.test.ts`):** Scheduled/expected offline grace (`expected_shutdown`) suppresses false check-in alarms; `revoke_location` preserves only prior `lastLocationAt` without forging fresh GPS; offline API posts keep form draft intact without silent background queueing (`prototype.spec.ts`).
- **SOS & Alert Idempotency (`prototype.test.ts`, `e2e.test.ts`):** Repeated `requestId` or 60s `idempotencyKey` requests never double-create reports or alerts.
- **Gemini Outage & Injection Handling (`prototype.test.ts`, `scripts/safetybench.mjs`):** Invalid images abort with `400` locally; refused/malformed JSON aborts with `502`; rate-limit/network failures fail safely (`503`) to manual entry.
- **Institutional Separation & Route Unknowns (`prototype.spec.ts`, `verify-web-browser.mjs`):** East ward outsider cannot inspect West ward analytics or verify closure; missing or expired categories render `Unknown`, never `Safe`.
- **Privacy UI Invariants (`verify-web-browser.mjs`):** Opening SafetyDock recipient selectors generates zero `POST /api/v1/sos` network dispatches; Explore map triggers zero geolocation queries before explicit `Enable location` click.

---

## 3. Reproducible Run Record & Latest Measured Execution

Canonical machine-readable run provenance lives in **[EVALUATION.json](EVALUATION.json)** (derived from `artifacts/jest.json`, `coverage/coverage-summary.json`, `artifacts/playwright.json`, `artifacts/security-summary.json`, `artifacts/performance-summary.json`, and `evaluation/results/gemini-results.json`).

**Latest Local Execution Snapshot (Base Commit `db46d08`, Working Tree `modified`, Node `v24.13.0`, macOS):**

| Suite / Check | Status | Passed / Measured | Failed / Skipped | Artifacts & Notes |
| --- | --- | --- | --- | --- |
| `npm run verify:docs` | `passed` | `24` features, `24` SafetyBench cases, 3 OpenAPI docs | `0` failed | Ajv Draft 2020-12 + SwaggerParser + secret scan + link checks |
| `npm run test:coverage` | `passed` | `65` tests across `5` suites (`48.82%` lines, `47.56%` statements, `41.12%` functions, `34.51%` branches) | `0` failed, `0` skipped | [jest.json](artifacts/jest.json), [coverage-summary.json](coverage/coverage-summary.json) |
| `npm run test:security` | `passed` | `7` Firebase policy assertions | `0` failed, `0` skipped | Real Firestore (`8180`) + Storage (`9299`) Emulators ([firebase-policy.log](artifacts/firebase-policy.log)) |
| `npm run test:e2e` | `passed` | `13` Playwright specs (includes `@accessibility` Axe WCAG A/AA & 7 viewports) | `0` failed, `0` skipped | [playwright.json](artifacts/playwright.json) (`5.5s`) |
| `npm run test:performance` | `measured` | Prototype mobile Lighthouse Perf `0.99`, A11y `1.0`, LCP `2254 ms`; Evaluation Perf `0.93`, A11y `1.0`, LCP `2252 ms`, TBT `0 ms` | Lab Chromium only | [performance-summary.json](artifacts/performance-summary.json) |
| `npm run eval:ai` | `blocked` | `0` live Gemini samples (`24` dataset cases ready) | N/A | Requires server-side `GEMINI_API_KEY` & `PROTOTYPE_GEMINI_MODEL` ([gemini-results.json](evaluation/results/gemini-results.json)) |
| Cloud Run Deployment / Field Metrics | `blocked` / `not_run` | `0` live cloud endpoints deployed yet | N/A | Awaits provisioned HTTPS deployment & governed pilot |

Never manually alter favorable metrics; regenerate [EVALUATION.json](EVALUATION.json) after clean commits with `npm run evidence -- --record-source` followed by suite runs and `npm run evidence`.

