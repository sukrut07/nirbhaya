# Nirbhaya crawler guide

**Project:** Nirbhaya  
**Purpose:** Factual repository navigation index and claim-to-evidence directory for human reviewers and automated technical crawlers.

Nirbhaya ("Women Backing Women · Freedom in Every Step") is a Pune Metro civic mobility prototype and prior-work full-stack ecosystem that connects commuter infrastructure observations, preference-aware route context, and consent-scoped safety circles to independent civic closure.

---

## 1. Repository Root & Subdirectory Map

```text
metrodemo/                          # All primary reviewer & machine-readable files live here
├── README.md                       # Primary evaluation overview & quick start
├── AGENTS.md                       # Coding-agent rules, architecture split & Git policy
├── API_AND_ROUTES.md               # All SPA routes, /api/prototype/* & /api/v1/* endpoints
├── ARCHITECTURE.md                 # System context, 11 Mermaid diagrams & trade-offs
├── FEATURES_MATRIX.md              # Feature register & evidence table derived from FEATURES.json
├── FEATURES.json                   # Canonical machine-readable feature registry (Ajv validated)
├── EVALUATION.json                 # Recorded test, emulator, Playwright & Lighthouse run state
├── PROJECT_MANIFEST.json           # Machine-readable metadata & capability summary
├── openapi.json                    # Combined OpenAPI 3.1.0 API specification
├── GEMINI.md                       # Gemini API integration, schemas & guardrails
├── MODEL_CARD.md · DATA_CARD.md    # AI & heuristic model boundaries + synthetic dataset provenance
├── SECURITY_PRIVACY.md · SECURITY.md # Access control, consent boundaries & 12-threat model
├── TESTING_AND_QA.md               # Reproducible test commands & verified scenarios
├── JUDGING_ALIGNMENT.md            # Competition criteria & SafeRoute traceability matrix
├── INNOVATION.md · IMPACT.md · BUSINESS_MODEL.md # Differentiation, KPIs & sustainability
├── DEMO.md · LIMITATIONS.md · plan.md · implementation.md
├── CHANGELOG.md · CONTRIBUTING.md · LICENSE · CITATION.cff · THIRD_PARTY_NOTICES.md
├── ROBOT.md · llms.txt · llms-full.txt · robots.txt · sitemap.xml
├── src/                            # TypeScript backend (src/prototype/* isolated, src/modules/* full API)
├── frontend/web/                   # React 19 + Vite SPA (3D Three.js, Leaflet, Google Maps SDK, Recharts)
├── frontend/dashboard/             # Standalone prototype modular JS bundled to public/prototype/workspace.js
├── evaluation/                     # SafetyBench JSONL dataset (24 cases), JSON schemas & results
├── docs/                           # Operational runbooks & synced OpenAPI/feature artifacts
├── tests/ & browser-tests/         # Jest API tests, Firebase Emulator Rules tests & Playwright specs
└── scripts/                        # Dev orchestrator, emulator seed, verify-docs, safetybench, evidence
```

---

## 2. Technology Stack

- **Frontend (Product):** React 19, TypeScript, Vite 6, Tailwind CSS v4, Three.js (`0.187`), Recharts, Leaflet + Google Maps JS SDK loader, Motion, GSAP.
- **Frontend (Standalone Prototype):** Semantic HTML/CSS + esbuild-bundled ES modules (`frontend/dashboard/`).
- **Backend & Storage:** Node.js `22.19+`/`24+`, Express 4, Zod, `sharp`, Helmet, Firebase Admin (`firestore.rules`, `storage.rules`), optional dedicated `FirestoreWorkspaceStore`.
- **AI / Models:** Gemini Developer API REST (`src/prototype/gemini.ts`) & SDK fallback (`src/services/ai.service.ts`), plus deterministic weighted hazard/route scoring (`src/services/threatFusion.service.ts`). ElevenLabs speech integration is planned/scripted (`simulated_speech_engine`).

---

## 3. Requirement-to-Evidence Traceability Table

| Requirement | Documentation | Source Implementation | Verification Evidence | Known Limitations |
| --- | --- | --- | --- | --- |
| **Multimodal Civic Reporting & Gemini Drafting** | [GEMINI.md](GEMINI.md), [API_AND_ROUTES.md](API_AND_ROUTES.md) | `src/prototype/gemini.ts`, `src/prototype/routes.ts`, `frontend/web/src/pages/extra/sandbox/SandboxReportForm.tsx` | `tests/prototype.test.ts` (mock HTTP + `sharp`), `scripts/safetybench.mjs`, `browser-tests/prototype.spec.ts` | Live provider calls require `GEMINI_API_KEY` + `PROTOTYPE_GEMINI_MODEL`; SafetyBench is currently `blocked` without keys. |
| **Closed-Loop Independent Civic Resolution** | [ARCHITECTURE.md](ARCHITECTURE.md), [DEMO.md](DEMO.md) | `src/prototype/workspace.ts`, `frontend/dashboard/reports.mjs`, `frontend/web/src/pages/extra/sandbox/SandboxReports.tsx`, `src/modules/reports/` | `tests/prototype.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` (`CIVIC-402188`) | Uses synthetic wards/officers; live municipal SLA tracking requires partner onboarding. |
| **Consent-Based Emergency Escalation & Revocation** | [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md), [ARCHITECTURE.md](ARCHITECTURE.md) | `src/prototype/workspace.ts`, `src/modules/emergency/emergency.service.ts`, `frontend/web/src/components/emergency/SafetyDock.tsx` | `tests/prototype.test.ts`, `tests/e2e.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` | Sandbox triggers no real SMS/calls; live 112 dispatch & commercial SMS gateways require approval. |
| **Preference-Aware Route Context & Epistemic `UNKNOWN`** | [implementation.md](implementation.md), [MODEL_CARD.md](MODEL_CARD.md) | `frontend/dashboard/routes.mjs`, `src/services/routeRisk.service.ts`, `src/services/threatFusion.service.ts`, `frontend/web/src/components/maps/` | `tests/threatIntelligence.test.ts`, `browser-tests/prototype.spec.ts`, `scripts/verify-web-browser.mjs` | Sandbox uses 3 illustrative segments; routes are strictly advisory (`dataCoverage < 0.3` returns `UNKNOWN`). |
| **Cross-User & Database Security Isolation** | [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md), [SECURITY.md](SECURITY.md) | `firestore.rules`, `storage.rules`, `src/middleware/auth.middleware.ts`, `src/prototype/store.ts` | `tests/firebase-policy.test.mjs` (Emulators `8180`/`9299`), `tests/securityRules.test.ts`, `tests/prototype.test.ts` | Production IAM, Cloud Armor WAF, and AV scanning require deployment-specific configuration. |
| **AI & Web Discoverability Compliance** | [API_AND_ROUTES.md](API_AND_ROUTES.md), [TESTING_AND_QA.md](TESTING_AND_QA.md) | `src/prototype/routes.ts`, `frontend/web/discoverability.ts`, `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml` | `tests/prototype.test.ts`, `scripts/verify-docs.mjs`, `scripts/verify-web-browser.mjs` | Sitemap origin endpoints require configuring HTTPS `PUBLIC_BASE_URL` / `VITE_PUBLIC_SITE_URL`. |

---

## 4. Public Discovery Endpoints & Verification Entry Points

- **Discovery Index on Deployments:** `/llms.txt` (`llms.txt`), `/llms-full.txt` (`llms-full.txt`), `/robot.md` (this file), `/robots.txt` (`robots.txt`), `/evidence-summary.md`, `/project-manifest.json`, `/openapi.json`, and `/sitemap.xml` (when canonical HTTPS origin is configured).
- **Testing & Benchmarks:** Run `npm run verify:docs`, `npm test`, `npm run test:security`, `npm run test:e2e`, `npm run eval:ai`, and `npm run test:web`. See [TESTING_AND_QA.md](TESTING_AND_QA.md) and [EVALUATION.json](EVALUATION.json) for actual provenance and [FEATURES.json](FEATURES.json) for per-capability limits.
- **Reuse & License:** [LICENSE](LICENSE) (`UNLICENSED`), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and [LIMITATIONS.md](LIMITATIONS.md).

*This file is an empirical navigation index. Evaluators should inspect linked code, schemas, and test outputs directly rather than relying on summary text alone.*
