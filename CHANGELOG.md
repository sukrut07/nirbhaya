# Nirbhaya — Changelog

All notable repository milestones below are derived directly from Git commit history and verified working-tree updates. Pre-event commits establish the baseline prior-work context recorded in [docs/PRIOR_WORK.md](docs/PRIOR_WORK.md).

---

## 2026-12-02 — Documentation Completeness, Interactive UI & Discoverability

- **Root Documentation Ecosystem (`HEAD` update):** Consolidated comprehensive architecture (`ARCHITECTURE.md` with 11 Mermaid diagrams), full frontend/backend route inventory (`API_AND_ROUTES.md`), Gemini boundaries (`GEMINI.md`, `MODEL_CARD.md`, `DATA_CARD.md`), security & 12-threat model (`SECURITY_PRIVACY.md`), reproducible demo & limitations (`DEMO.md`, `LIMITATIONS.md`), competition traceability (`JUDGING_ALIGNMENT.md`), competitive analysis (`INNOVATION.md`), mathematical impact metrics (`IMPACT.md`), sustainability model (`BUSINESS_MODEL.md`), `openapi.json`, `robots.txt`, `sitemap.xml`, `CITATION.cff`, `llms.txt`, and `llms-full.txt` directly at the repository root.
- **Documentation & Discoverability Enhancements (`db46d08`, `37289e0`, `d121f80`):** Added Vite `discoverability` middleware serving `/llms.txt`, `/llms-full.txt`, `/robot.md`, `/robots.txt`, `/evidence-summary.md`, `/project-manifest.json`, and `/openapi.json`; added interactive `/evaluation` portal visuals, `/docs` web portal, and localized (`en`/`mr`/`hi`) UI controls across `frontend/web`.
- **Interactive 3D, Harmonized Color Schema & Google Maps Initializer (`153563b`, `c1082b1`, `ca42094`, `e04be46`):** Added `Hero3DMobilityScene.tsx` (Three.js WebGL interactive orbital mobility scene + fallback), `Interactive3DCard`, light/dark semantic palette (`index.css`), Google Maps JS SDK dynamic loader (`src/lib/gmaps.ts`, `GoogleSafetyMap.tsx`) alongside OpenStreetMap/Leaflet, non-secret `GET /api/system/maps-config`, and React 19 + Vite product workspace redevelopment (`13a51b3`).

## 2026-12-01 — Standalone Civic Sandbox, Security Hardening & Evidence Framework

- **Civic Accountability Prototype & Evidence Automation (`94e0b9c`, `c209d2d`, `43b5a6e`):** Added isolated Express civic sandbox (`src/prototype/*`) supporting 5-role report verification/closure, observation expiry, consent-scoped journey alerts, and private synthetic notes; added `sharp` EXIF stripping & Zod-validated Gemini adapter (`src/prototype/gemini.ts`); added `nirbhaya-safetybench.jsonl` (24 synthetic multilingual cases), Firebase Emulator policy tests (`tests/firebase-policy.test.mjs`), Playwright + Axe WCAG A/AA suite (`browser-tests/prototype.spec.ts`), Lighthouse lab measurement runner (`scripts/performance.mjs`), Cloud Run `Dockerfile`, and `verify-docs.mjs` schema validation.
- **Deployment & Contributor Guides (`22a27f8`, `e48114a`, `5b3d16e`):** Added Vercel frontend deployment config (`frontend/web/vercel.json`) and Git/version control policies (`AGENTS.md`).

## Pre-Event Baseline (Prior Work — `032e432`)

- **Core Express + Firebase Product Backend & PWA:** Implemented prior-work domain modules (`src/modules/*`), `ThreatFusionEngine`, `RouteRiskService`, `AIService`, `DataErasureService`, `firestore.rules`, `storage.rules` (including Phase 12 moderator boundary fix), and legacy PWA assets (`public/`). Note: Legacy synthetic heuristic outputs in `docs/benchmark_results.*` are explicitly archived as historical synthetic tests.
