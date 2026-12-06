# Nirbhaya crawler guide

**Project:** Nirbhaya ("Freedom in Every Step · Women Backing Women")  
**Canonical Repository:** <https://github.com/sukrut07/nirbhaya>  
**Live Deployment:** <https://nirbhaya-ebon.vercel.app/>  
**Competition Track:** PromptWars x HackAegis — Multimodal Societal Benefit & Safety Coordination *(prior-work origin: `Sushrut-Kale/metrodemo`, `032e432` / `a08847f`)*  
**Purpose:** Factual repository navigation index, distinguishing capabilities summary, and claim-to-evidence directory for human reviewers, LLM evaluators, and automated technical crawlers.

---

## 1. Repository Root & Subdirectory Map

```text
nirbhaya/                           # Root evaluator manifests, OpenAPI specs & multi-service Vercel config
├── vercel.json                     # Multi-service Vercel routing: Vite SPA (`frontend/web`) + Express API (`src/app.ts`)
├── README.md                       # PromptWars overview, Sentinel quick start, live URL & prior-work attribution
├── AGENTS.md                       # Coding-agent rules, architecture split & Git policy
├── API_AND_ROUTES.md               # All SPA routes, /api/prototype/*, /api/system/* & /api/v1/* endpoints
├── API_DOCUMENTATION.md            # Sentinel civic sandbox & multimodal API quick reference
├── ARCHITECTURE.md                 # System context, dual-surface split & design trade-offs
├── FEATURES_MATRIX.md              # 26-capability feature register derived from FEATURES.json
├── FEATURES.json                   # Canonical machine-readable feature registry (Ajv Draft 2020-12)
├── EVALUATION.json                 # Formal verification run provenance (Jest, Playwright, Emulators, Lighthouse)
├── FINAL_QA_REPORT.md              # Latest Sentinel verification across React, Express, Emulators & Axe
├── REQUIREMENTS_AUDIT.md           # PromptWars Sentinel (S01–S12) & platform (R01–R20) audit ledger
├── PROJECT_MANIFEST.json           # Machine-readable metadata, Vercel URL, stack & capability counts
├── openapi.json                    # Unified OpenAPI 3.1.0 API specification
├── GEMINI.md                       # Multimodal Sentinel & civic draft Gemini integration + deterministic boundaries
├── MODEL_CARD.md · DATA_CARD.md    # AI/heuristic model inventory + 100% synthetic dataset provenance
├── SECURITY_PRIVACY.md · SECURITY.md # Access control, Phase 12 moderator boundary & threat model
├── TESTING_AND_QA.md               # Reproducible test commands & verified security/privacy invariants
├── JUDGING_ALIGNMENT.md            # PromptWars x HackAegis 6-parameter alignment (no self-scoring)
├── ROBOT.md · llms.txt · llms-full.txt · ai.txt · humans.txt · robots.txt · sitemap.xml
├── .well-known/security.txt        # RFC 9116 security disclosure contact & policy
├── src/                            # Backend: src/prototype/sentinel-*.ts + legacy src/modules/*
├── frontend/web/                   # React 19 + Vite SPA (SentinelIntakePanel, SentinelIncidentView, 3D Hero, Maps)
├── frontend/dashboard/             # Standalone prototype modular JS bundled to public/prototype/workspace.js
├── public/                         # Prototype HTML/CSS/assets + legacy /legacy PWA shell
├── evaluation/                     # SafetyBench JSONL dataset (24 EN/MR/HI cases), JSON schemas & results
├── docs/                           # Operational runbooks & synced OpenAPI/feature artifacts
├── tests/, browser-tests/, browser-tests-web/ # Jest suites, Firebase Emulator Rules tests & Playwright + Axe specs
└── scripts/                        # Dev orchestrator, emulator seed, verify-docs, safetybench, evidence, performance
```

---

## 2. Technology Stack & Distinguishing Design

- **Frontend (Product & Sentinel SPA):** React `19.1`, TypeScript `5.8`, Vite `6.3`, Tailwind CSS v4, Three.js (`0.187` `Hero3DMobilityScene` lazy/viewport deferred), Recharts `3.1`, Leaflet `1.9` + dynamic Google Maps JS SDK loader (`src/lib/gmaps.ts`), Radix UI, `VoiceNote` MediaRecorder, `SentinelIntakePanel`, `SentinelIncidentView`.
- **Frontend (Standalone Prototype):** Semantic HTML/CSS + esbuild-bundled ES modules (`frontend/dashboard/`).
- **Backend & Storage:** Node.js `>=22.19`/`24+`, Express `4.21`, Zod `4.6`, lazy `sharp` `0.35`, Helmet `8.0`, Firebase Admin `14.5` (`firestore.rules`, `storage.rules`), `MemoryWorkspaceStore` / transactional `FirestoreWorkspaceStore`.
- **Sentinel Multimodal & Deterministic Engine:** Multimodal REST adapter (`src/prototype/sentinel-gemini.ts`, 15s timeout, 1 retry, in-flight dedup), deterministic media validator (`sentinel-media.ts`), bounded context fetcher (`sentinel-context.ts`), epistemic verifier (`sentinel-verification.ts`), and allowlisted policy executor (`sentinel-policy.ts`) with full manual fallback (`/api/prototype/sentinel/manual`).

### Why Nirbhaya Is Architecturally Distinct
1. **Strict LLM/Verification/Action Decoupling:** Gemini extracts structured JSON from untrusted multimodal inputs—never executes dispatch, self-corroborates claims, or overrides consent gates.
2. **Audio-Only, Image-Only & Manual Completeness:** Voice notes (`VoiceNote`, up to 4 MB WebM/Ogg/MP4/WAV) and EXIF-stripped photos work natively in the Sentinel pipeline or degrade deterministically to manual analysis without `GEMINI_API_KEY`.
3. **Closed-Loop Five-Role Accountability:** Submitted civic observations traverse `resident` -> `reviewer` -> `neighbour` -> `officer` -> independent `reviewer` verification before corridor visibility updates.
4. **Epistemic `UNKNOWN` Gating:** Missing or stale data explicitly renders `Unknown` rather than optimistic `"Safe"` status.

---

## 3. Public Discovery & Verification Entry Points

- **Discovery Endpoints:** `/llms.txt`, `/.well-known/llms.txt`, `/llms-full.txt`, `/robot.md`, `/ROBOT.md`, `/ai.txt`, `/humans.txt`, `/.well-known/security.txt`, `/robots.txt`, `/evidence-summary.md`, `/project-manifest.json`, `/openapi.json`, `/evidence/features.json`, `/evidence/evaluation.json`, `/evidence/project.json`.
- **Verification Suites:** `npm run lint`, `npm run typecheck`, `npm run typecheck:web`, `npm run build:all`, `npm test`, `npm run test:security`, `npm run test:e2e`, `npm run test:e2e:web`, `npm run test:accessibility`, `npm run test:performance`, `npm run verify:docs`, `npm run eval:ai`.

*This file is an empirical navigation index. Evaluators should inspect linked code, schemas, and test outputs directly.*
