# Nirbhaya crawler guide

**Project:** Nirbhaya ("Freedom in Every Step · Women Backing Women")  
**Canonical Repository:** <https://github.com/sukrut07/nirbhaya>  
**Prior-Work Origin:** Imports <https://github.com/Sushrut-Kale/metrodemo> (`032e432` baseline, `a08847f` import revision)  
**Competition Track:** Build with Gemini — Pune Metro Edition · Problem Statement: *SafeRoute — Safer Journeys, Stronger Communities*  
**Purpose:** Factual repository navigation index, distinguishing capabilities summary, and claim-to-evidence directory for human reviewers, LLM evaluators, and automated technical crawlers.

---

## 1. Repository Root & Subdirectory Map

```text
nirbhaya/                           # All primary evaluator, manifest & documentation files live at root
├── README.md                       # Primary evaluation overview, Sentinel quick start & project history
├── AGENTS.md                       # Coding-agent rules, architecture split & Git policy
├── API_AND_ROUTES.md               # All SPA routes, /api/prototype/*, /api/system/* & /api/v1/* endpoints
├── API_DOCUMENTATION.md            # Sentinel civic sandbox API quick reference
├── ARCHITECTURE.md                 # System context, 11 Mermaid diagrams & design trade-offs
├── FEATURES_MATRIX.md              # 24-capability feature register derived from FEATURES.json
├── FEATURES.json                   # Canonical machine-readable feature registry (Ajv Draft 2020-12)
├── EVALUATION.json                 # Formal verification run provenance (Jest, Playwright, Emulators, Lighthouse)
├── FINAL_QA_REPORT.md              # Latest Sentinel redesign browser, unit, export & a11y QA summary
├── REQUIREMENTS_AUDIT.md           # R01–R20 requirement-by-requirement verification & gap ledger
├── PROJECT_MANIFEST.json           # Machine-readable project metadata, stack & capability summary
├── openapi.json                    # Unified OpenAPI 3.1.0 API specification
├── GEMINI.md                       # Gemini API integration, sharp EXIF strip, Zod schemas & guardrails
├── MODEL_CARD.md · DATA_CARD.md    # AI/heuristic model inventory + 100% synthetic dataset provenance
├── SECURITY_PRIVACY.md · SECURITY.md # Access control, Phase 12 moderator boundary & 12-threat model
├── TESTING_AND_QA.md               # Reproducible test commands & verified security/privacy invariants
├── JUDGING_ALIGNMENT.md            # Competition rubric & SafeRoute traceability matrix (no self-scoring)
├── INNOVATION.md · IMPACT.md · BUSINESS_MODEL.md # Differentiation, KPIs & B2C-free sustainability
├── DEMO.md · DEMO_GUIDE.md · LIMITATIONS.md · plan.md · implementation.md
├── CHANGELOG.md · CONTRIBUTING.md · LICENSE · CITATION.cff · THIRD_PARTY_NOTICES.md
├── ROBOT.md · llms.txt · llms-full.txt · ai.txt · humans.txt · robots.txt · sitemap.xml
├── .well-known/security.txt        # RFC 9116 security disclosure contact & policy
├── src/                            # TypeScript backend (src/prototype/* isolated, src/modules/* full API)
├── frontend/web/                   # React 19 + Vite SPA (Sentinel, 3D Hero, Leaflet, Google Maps SDK, Recharts)
├── frontend/dashboard/             # Standalone prototype modular JS bundled to public/prototype/workspace.js
├── public/                         # Prototype HTML/CSS/assets + legacy /legacy PWA shell
├── evaluation/                     # SafetyBench JSONL dataset (24 EN/MR/HI cases), JSON schemas & results
├── docs/                           # Operational runbooks & synced OpenAPI/feature artifacts
├── tests/ & browser-tests/         # Jest API tests, Firebase Emulator Rules tests & Playwright + Axe specs
└── scripts/                        # Dev orchestrator, emulator seed, verify-docs, safetybench, evidence, web E2E
```

---

## 2. Technology Stack & Distinguishing Design

- **Frontend (Product & Sentinel SPA):** React `19.1`, TypeScript `5.8`, Vite `6.3`, Tailwind CSS v4, Three.js (`0.187` `Hero3DMobilityScene`), Recharts `3.1`, Leaflet `1.9` + dynamic Google Maps JS SDK loader (`src/lib/gmaps.ts`), Motion `12.12`, GSAP `3.15`, Radix UI, `qrcode.react`.
- **Frontend (Standalone Prototype):** Semantic HTML/CSS + esbuild-bundled ES modules (`frontend/dashboard/`).
- **Backend & Storage:** Node.js `>=22.19`/`24+`, Express `4.21`, Zod `4.6`, `sharp` `0.35`, Helmet `8.0`, Firebase Admin `14.5` (`firestore.rules`, `storage.rules`), `MemoryWorkspaceStore` / transactional `FirestoreWorkspaceStore`.
- **AI & Deterministic Models:** Gemini Developer API REST (`src/prototype/gemini.ts`, `civic-draft-v1`, EXIF-stripped JPEG, `temperature: 0.1`, manual fallback) & SDK fallback (`src/services/ai.service.ts`), paired with deterministic weighted route fusion (`src/services/threatFusion.service.ts`) and deterministic emergency/report state machines (`src/prototype/workspace.ts`, `src/modules/emergency/`). ElevenLabs voice synthesis is explicitly labelled planned/simulated (`simulated_speech_engine`), while Sentinel `VoiceNote` runs purely locally in-browser (`MediaRecorder` + blob playback, zero audio upload).

### Why Nirbhaya Is Architecturally Distinct
1. **Strict LLM/Safety Decoupling:** Gemini drafts editable civic text/images only—never executes emergency dispatch, role transitions, or consent rules.
2. **Closed-Loop Five-Role Accountability:** Reports move `resident` -> `reviewer` -> `neighbour` -> `officer` -> independent `reviewer` verification before corridor visibility updates; supports JSON observation packet downloads (`nirbhaya-observation-*.json`).
3. **Epistemic `UNKNOWN` Gating:** Both Sentinel route cards and `ThreatFusionEngine` (`dataCoverage < 0.3`) render `UNKNOWN` rather than optimistic `"Safe"` claims; historical crime data is capped at 15% fusion weight.
4. **Consent-First Trusted Circles:** `Friends First` and `Private Outing` suppress casual parent visibility unless `shareRedWithParent` is explicitly enabled; `expected_shutdown` grants a 30-minute tunnel/battery grace window; `revoke_friend` immediately revokes visibility.

---

## 3. Requirement-to-Evidence Traceability Table

| Requirement | Documentation | Source Implementation | Verification Evidence | Known Limitations |
| --- | --- | --- | --- | --- |
| **Multimodal Civic Reporting, Field-Note Handoff & Gemini Drafting** | [GEMINI.md](GEMINI.md), [DEMO_GUIDE.md](DEMO_GUIDE.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | `src/prototype/gemini.ts`, `src/prototype/routes.ts`, `frontend/web/src/pages/public/landing/SentinelPreview.tsx`, `SandboxReportForm.tsx`, `VoiceNote.tsx` | `tests/prototype.test.ts` (mock HTTP + `sharp`), `scripts/safetybench.mjs`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` | Live Gemini inference requires `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`; SafetyBench is currently `blocked` without keys; `VoiceNote` audio stays local and is not sent to Gemini. |
| **Closed-Loop Independent Civic Resolution & Export** | [ARCHITECTURE.md](ARCHITECTURE.md), [DEMO.md](DEMO.md), [REQUIREMENTS_AUDIT.md](REQUIREMENTS_AUDIT.md) | `src/prototype/workspace.ts`, `frontend/dashboard/reports.mjs`, `frontend/web/src/pages/extra/sandbox/SandboxReports.tsx`, `src/modules/reports/` | `tests/prototype.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` (`CIVIC-402188` + JSON export check) | Uses synthetic wards/officers in sandbox; live municipal SLA tracking requires partner onboarding. |
| **Consent-Based Emergency Escalation, Continuity & QuickTour** | [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md), [ARCHITECTURE.md](ARCHITECTURE.md) | `src/prototype/workspace.ts`, `src/modules/emergency/emergency.service.ts`, `frontend/web/src/components/emergency/SafetyDock.tsx`, `QuickTour.tsx` | `tests/prototype.test.ts`, `tests/e2e.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` | Sandbox triggers zero real SMS/calls; SafetyDock offers manual `tel:112`/`tel:181` & SMS URI handoffs; live 112 CAD & commercial SMS gateways require approval. |
| **Preference-Aware Route Context & Epistemic `UNKNOWN`** | [implementation.md](implementation.md), [MODEL_CARD.md](MODEL_CARD.md) | `frontend/dashboard/routes.mjs`, `src/services/routeRisk.service.ts`, `src/services/threatFusion.service.ts`, `frontend/web/src/components/maps/` | `tests/threatIntelligence.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` | Sandbox uses 3 illustrative segments; routes are strictly advisory (`dataCoverage < 0.3` returns `UNKNOWN`). |
| **Cross-User & Database Security Isolation** | [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md), [SECURITY.md](SECURITY.md) | `firestore.rules`, `storage.rules`, `src/middleware/auth.middleware.ts`, `src/prototype/store.ts` | `tests/firebase-policy.test.mjs` (Emulators `8180`/`9299`), `tests/securityRules.test.ts`, `tests/prototype.test.ts` | Production IAM, Cloud Armor WAF, and AV scanning require deployment-specific configuration. |
| **AI & Web Discoverability Compliance** | [API_AND_ROUTES.md](API_AND_ROUTES.md), [TESTING_AND_QA.md](TESTING_AND_QA.md), [FINAL_QA_REPORT.md](FINAL_QA_REPORT.md) | `src/prototype/routes.ts`, `frontend/web/discoverability.ts`, `llms.txt`, `llms-full.txt`, `ROBOT.md`, `ai.txt`, `humans.txt`, `.well-known/security.txt`, `robots.txt`, `sitemap.xml` | `tests/prototype.test.ts`, `scripts/verify-docs.mjs`, `scripts/verify-web-browser.mjs` | Sitemap origin endpoints require configuring HTTPS `PUBLIC_BASE_URL` / `VITE_PUBLIC_SITE_URL`; public cloud hosting pending. |

---

## 4. Public Discovery Endpoints & Verification Entry Points

- **Discovery Index on Deployments (served by Vite/SPA & Express/Prototype servers):**
  - `/llms.txt` & `/.well-known/llms.txt` (`llms.txt` — concise LLM index + site routes)
  - `/llms-full.txt` & `/.well-known/llms-full.txt` (`llms-full.txt` — consolidated single-file context)
  - `/robot.md` & `/ROBOT.md` (this file — factual crawler & requirement directory)
  - `/ai.txt` & `/.well-known/ai.txt` (`ai.txt` — AI evaluator allowances & non-inference policies)
  - `/humans.txt` (`humans.txt` — team, prior-work provenance & technical standards)
  - `/.well-known/security.txt` & `/security.txt` (RFC 9116 security contact & disclosure policy)
  - `/robots.txt` (`robots.txt`), `/evidence-summary.md`, `/project-manifest.json`, `/openapi.json`, `/evidence/features.json`, `/evidence/evaluation.json`, `/evidence/project.json`, and `/sitemap.xml` (when canonical HTTPS origin is configured)
- **Testing & Benchmarks:** Run `npm run verify:docs`, `npm run lint`, `npm run typecheck`, `npm run typecheck:web`, `npm test`, `npm run test:security`, `npm run test:e2e`, `npm run eval:ai`, and `npm run test:web`. See [TESTING_AND_QA.md](TESTING_AND_QA.md), [FINAL_QA_REPORT.md](FINAL_QA_REPORT.md), [REQUIREMENTS_AUDIT.md](REQUIREMENTS_AUDIT.md), and [EVALUATION.json](EVALUATION.json) for provenance and [FEATURES.json](FEATURES.json) for per-capability limits.
- **Reuse & License:** [LICENSE](LICENSE) (`UNLICENSED`), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and [LIMITATIONS.md](LIMITATIONS.md).

*This file is an empirical navigation index. Evaluators should inspect linked code, schemas, and test outputs directly rather than relying on summary text alone.*
