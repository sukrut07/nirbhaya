# Nirbhaya — Product Roadmap & Delivery Plan

This roadmap organizes Nirbhaya milestones by **P0 (Core Demonstration & Evidence)**, **P1 (Product Differentiation & Community Depth)**, and **P2 (Approval-Gated Production Rollout)** based strictly on current repository capabilities—without fabricated completion percentages or unverified production timelines.

---

## 1. Current Stage Snapshot

- **Current Stage:** Verified interactive civic sandbox (`:8080/prototype`), verified full-stack React 19 + Firebase Emulator product workspace (`:5173/`), automated schema/OpenAPI/security/accessibility/browser suites, and root-level AI/human evaluation documentation.
- **Prior-Work Disclosure:** Builds upon pre-event backend/PWA work recorded at `032e4323ee124f00a81c41e6f77ff9e694262d68` and extended during December 1–2, 2026 ([docs/PRIOR_WORK.md](docs/PRIOR_WORK.md)).

---

## 2. Prioritized Scope Matrix

### P0 — Essential Demonstration & Verifiable Core
| Workstream | Current Repo Status | Acceptance Criteria |
| --- | --- | --- |
| **Multimodal Civic Report Intake (EN/MR/HI)** | Implemented (`CIVIC-001`, `AI-002`); manual flow verified end-to-end; Gemini verified against mocks (`AI-001` requires key). | Commuter drafts/edits report in any supported language with optional `sharp`-sanitized photo; provider failure cleanly falls back to manual submit. |
| **5-Role Independent Civic Closure** | Verified in Jest + Playwright (`CIVIC-002`, `CIVIC-003`). | Only distinct actors advance `submitted` → `reviewed` → `confirmed` → `assigned` → `action_recorded` → `resolved`/`reopened`. |
| **Preference-Aware Route Comparison & Explicit Unknowns** | Verified in sandbox (`CIVIC-005`) + deterministic fusion implemented (`ThreatFusionEngine`). | Filtering by lighting/access reflects active verified state; expired/sparse segments render explicit `UNKNOWN`. |
| **Trusted-Circle Consent & Sandbox Alerts** | Sandbox + Emulator backend verified (`GUARD-001`). | Adult commuter isolates `shareWithFriend` vs `shareRedWithParent`; instant friend revocation removes session access cleanly. |
| **Evaluated Evidence & OpenAPI Sync** | Automated via `verify:docs` & `generate:api` (`EVAL-001`). | Schema checks, OpenAPI validators, Jest/Playwright/Security/Browser suites execute reproducibly from root scripts. |
| **Responsive & Accessible Web Experience** | Verified across `320px–1600px` + WCAG 2.0/2.1 A/AA (`WEB-001`). | Zero horizontal overflow, full keyboard dialog control, `axe-core` zero violations on core routes. |

### P1 — Competitive Product Differentiation
| Workstream | Current Repo Status | Remaining Engineering Tasks |
| --- | --- | --- |
| **Device Continuity & Expected Offline Handling** | Sandbox simulation verified (`GUARD-002`) + PWA `EmergencyService` implemented with limitation notices. | Run soak reliability checks for background Cloud Scheduler escalation (`POST /api/v1/safety/escalate`). |
| **React Product Workspace (Community, Pods, Events, Trust, Maps)** | Implemented & verified on local Firebase Emulators (`COMM-001`, `COMM-002`, Three.js 3D hero, Leaflet + Google Maps SDK switcher, Recharts dashboards). | Harden multi-user abuse/moderation workflows, expand accepted-contact direct messaging E2E checks, configure optional live Google Maps browser key. |
| **Encrypted Private Incident Vault & 48h Erasure** | Firestore/Storage isolation rules verified (`PRIV-002`), `DataErasureService` implemented. | Automate scheduled Cloud Tasks/Scheduler erasure runner validation against staging storage buckets. |
| **Multilingual Voice Assistance & Live Gemini SafetyBench** | SafetyBench harness built (`AI-005`); legacy `/ai/transcribe` scripted (`AI-004`). | Execute `npm run eval:ai` with provisioned key; review multilingual output with fluent Marathi/Hindi reviewers; evaluate real STT/ElevenLabs adapter under strict consent. |

### P2 — Production Rollout & Institutional Expansion (Approval-Gated)
| Workstream | Blocker / External Dependency | Acceptance Requirement |
| --- | --- | --- |
| **Cloud Hosting Deployment (Vercel / Cloud Run / Firebase Gen 2)** | Authorized cloud project, custom HTTPS origin (`PUBLIC_BASE_URL`, `VITE_PUBLIC_SITE_URL`), Secret Manager keys. | `npm run smoke:deployment` green across `/evaluation`, `/llms.txt`, `/robots.txt`, `/sitemap.xml`, and Firestore TTL checks. |
| **Native Mobile Gestures & Widgets (Android/iOS)** | Mobile native builds outside web browser sandbox (`LIMITATIONS.md`). | Background location services, offline write retry queue, OS volume/power gestures, and physical device QA. |
| **Production SMS / Voice Emergency Gateways** | Commercial provider accounts (Fast2SMS/Gupshup) + signed webhooks. | End-to-end delivery latency & failure retry audit without simulated fallbacks. |
| **Authorised Aadhaar / Campus SSO & 112 CAD Integrations** | Official UIDAI/DigiLocker licensing, university IT SSO, Maharashtra Police 112 ERSS MOUs (`GUARD-003`). | Written regulatory clearance + security penetration test prior to enabling non-demo UI toggles. |
| **Municipal Ward & Campus Pilot Rollout** | Signed civic/campus partner participation (`CIVIC-007`). | Independent baseline vs post-pilot KPI audit per [IMPACT.md](IMPACT.md). |

---

## 3. Technical Risks & Mitigations

- **Cold-Start / Rate-Limit Spikes on Maps/AI:** Mitigated via dual OSM/Google Maps fallback, `sharp` payload caps, `12s` Gemini timeout, and per-IP/session limiters; requires Cloud Armor + Redis backing in multi-instance production.
- **Multilingual Ambiguity & Prompt Injection:** Mitigated via explicit `unknown` categories, human review before publishing, and `SafetyBench` prompt-injection cases (`CIVIC-019`, `020`).
- **Stale / Missing Data False Reassurance:** Mitigated architecturally via `retentionHours` expiry checks and `dataCoverage < 0.3` → `UNKNOWN` gating.

See [DEMO.md](DEMO.md), [TESTING_AND_QA.md](TESTING_AND_QA.md), and [LIMITATIONS.md](LIMITATIONS.md).
