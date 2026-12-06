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

**Latest Local Execution Snapshot (Sentinel Recovery Verification, Node `v24.13.0`, macOS):**

| Suite / Check | Status | Passed / Measured | Failed / Skipped | Artifacts & Notes |
| --- | --- | --- | --- | --- |
| `npm run verify:docs` | `passed` | `26` features, `24` SafetyBench cases, 3 OpenAPI docs | `0` failed | Ajv Draft 2020-12 + SwaggerParser + secret scan + link checks |
| `npm run lint` & strict typechecks | `passed` | ESLint (`src/prototype`, `frontend/web/src`), `tsc --noEmit`, `frontend/web --noUnusedLocals` | `0` errors | Local + `.github/workflows/verify.yml` CI |
| `npm run test:coverage` | `passed` | `78` tests across `7` suites (`52.6%` lines, `51.21%` statements, `45.77%` functions, `42.7%` branches; Sentinel/prototype core `84%–95.45%`) | `0` failed, `0` skipped | `artifacts/jest.json`, `coverage/coverage-summary.json` |
| `npm run test:integration` | `passed` | `27` integration tests across `3` suites (`sentinel`, `prototype`, `e2e`) | `0` failed, `0` skipped | `tests/sentinel.test.ts`, `tests/prototype.test.ts`, `tests/e2e.test.ts` |
| `npm run test:security` | `passed` | `7` Firebase policy assertions | `0` failed, `0` skipped | Real Firestore (`8180`) + Storage (`9299`) Emulators (`artifacts/firebase-policy.log`) |
| `npm run test:e2e` | `passed` | `13` Playwright specs (includes `@accessibility` Axe WCAG A/AA & 7 viewports `320px–1600px`) | `0` failed, `0` skipped | `artifacts/playwright.json` (`5.6s`) |
| `npm run test:e2e:web` | `passed` | `3` React Sentinel E2E specs (Scenarios A–D, action persistence, JSON export, denied permissions, light/dark Axe WCAG A/AA across 6 routes) | `0` failed, `0` skipped | `playwright.web.config.ts` (`23.7s`) |
| `npm run test:performance` | `measured` | Lighthouse `13.6.0` mobile lab: `/` Perf `0.85` A11y `1.0` CLS `0`; `/demo` Perf `0.85` A11y `1.0` CLS `0` TBT `0ms`; `/evaluation` Perf `0.99` A11y `1.0` CLS `0.0067`; `/prototype` Perf `0.99` A11y `1.0` CLS `0.0213`; `/api/*` `1–2ms` | Lab Chromium only | `artifacts/performance-summary.json` |
| `npm audit --omit=dev` | `passed` | Root & `frontend/web` production dependency trees | `0` vulnerabilities | Pinned `websocket-driver >= 0.8.3` |
| `npm run eval:ai` | `blocked` | `0` live Gemini samples (`24` dataset cases ready) | N/A | Requires server-side `GEMINI_API_KEY` & `PROTOTYPE_GEMINI_MODEL` ([gemini-results.json](evaluation/results/gemini-results.json)) |
| Vercel Deployment / Field Metrics | `partial` / `not_run` | Multi-service `vercel.json` + lazy `sharp` + ADC guard simulated locally (`VERCEL=1`); live post-push check pending | N/A | `https://nirbhaya-ebon.vercel.app/` verified post-push; governed field pilot pending |

Never manually alter favorable metrics; regenerate [EVALUATION.json](EVALUATION.json) after clean commits with `npm run evidence -- --record-source` followed by suite runs and `npm run evidence`.

