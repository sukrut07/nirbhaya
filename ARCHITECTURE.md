# Nirbhaya — Technical Architecture

Nirbhaya employs a **modular monolith + isolated sandbox architecture**. A single TypeScript/Express codebase hosts the strict prior-work `/api/v1/*` product services alongside an isolated, zero-credential `/api/prototype/*` public demonstration router—plus a standalone Cloud Run entry point (`src/prototype/server.ts`) and a React 19 + Vite product SPA (`frontend/web/`).

---

## 1. System Context & Actors

| Actor | Interaction Scope & Permissions | System Boundary |
| --- | --- | --- |
| **Individual Commuter (`user` / `resident`)** | Submits civic reports, uses route preferences, configures trusted circles & outings, starts journeys, saves private notes/vault items. | Owns `users/{uid}`, `trustedContacts`, `safetySessions`, `privateEvidence`, and sandbox `privateNote`. |
| **Community Verifier (`neighbour`)** | Reads reviewed public community threads and corroborates reviewed civic reports (`confirm`). | Cannot view draft reports (`submitted`), `rejected` items, `privateNote`, or `safetySessions`. |
| **Trusted Friend (`friend`)** | Receives consented `yellow` / `red` alerts and optional `lastLocationAt` while `shareWithFriend === true` and session active. | Immediately loses access upon revocation (`revoke_friend`) or session expiry. |
| **Secondary / Parent Contact (`parent`)** | Receives emergency escalation alerts **only** on `red` alerts when explicit opt-in (`shareRedWithParent`) is enabled. | Denied `yellow` alerts, active casual location, and private notes by server view filtering & Firestore rules. |
| **Community Moderator (`moderator`)** | Screens forum posts/comments (`posts`, `comments` flags). | **Explicitly blocked** from `safetySessions`, `locationUpdates`, `emergencyAlerts`, and `trustedContacts` (`firestore.rules`). |
| **Civic Steward / Ward Officer (`civic_agent` / `officer`)** | Views tenant-scoped verified cases, assigns repairs, and uploads corrective remediation evidence. | Tenant-scoped; cannot access unreviewed private user details or unilaterally close a case (`verify_closure` denied to officer). |
| **Independent Civic Reviewer (`reviewer`)** | Screens incoming drafts (`review`/`reject`), audits officer corrective evidence, and executes `verify_closure` or `reopen`. | Separated from repair execution (`officer`) to prevent self-certification. |
| **Institution / Campus / Employer Admin (`admin`)** | Reviews aggregated corridor analytics (`pilot/overview`) and manages tenant configuration. | Sees aggregate counts/timings; personal evidence vaults remain strictly `owner`-only. |
| **Emergency Services (`112` / `181`)** | Presented as explicit user-triggered `tel:112` / `tel:181` native dialer links (React SPA) or informational card. | **No live government API dispatch integration** (`policeStationDispatched: false` by default). |

---

## 2. Layered Application Architecture

- **Presentation Layer:**
  - **Product SPA (`frontend/web/src/`):** React 19 + Vite 6 + Tailwind v4, React Router v7 routes (`/` landing, `/login`, `/dashboard/*`, `/institution/*`, `/demo`, `/evaluation`, `/docs`), Three.js 3D WebGL scene (`Hero3DMobilityScene.tsx`), Recharts (`NirbhayaCharts.tsx`), OpenStreetMap/Leaflet (`PuneSafetyMap.tsx`), Google Maps JS SDK (`GoogleSafetyMap.tsx`).
  - **Standalone Prototype Dashboard (`frontend/dashboard/` & `public/prototype/`):** `esbuild`-bundled vanilla ES modules (`workspace.mjs`, `reports.mjs`, `routes.mjs`, `journey.mjs`) with zero external auth dependencies.
  - **Legacy PWA Shell (`public/`):** Mounted explicitly under `/legacy` in `src/app.ts` (`index.html`, `sw.js`, `manifest.json`).
- **API Gateway & Security Middleware (`src/app.ts`, `src/middleware/`):**
  - Helmet 8 CSP (restricting scripts/images to `'self'`, Google Maps SDK, OSM tiles, and Firebase emulator hosts), CORS origin allowlist, `correlationIdMiddleware`, sliding-window rate limiting (`standardRateLimiter`, `strictRateLimiter`, and prototype `200 req/min` + `/draft` `10 req/min`), and `Sec-Fetch-Site: cross-site` CSRF check on sandbox mutations.
- **Domain Services (`src/modules/` & `src/services/`):**
  - Deterministic Emergency State Machine (`EmergencyService` & `prototype/workspace.ts`), Multimodal Civic Drafting (`createGeminiProvider` & `AIService`), Threat Fusion (`ThreatFusionEngine` + Models A/B/C/Env + `RouteRiskService`), Data Erasure Queue (`DataErasureService`), and Geospatial Privacy (`quantizeCoordinates`, `encodeGeohash`, `calculateHaversineDistance`).
- **Persistence Layer (`src/config/firebase.ts`, `src/prototype/store.ts`):**
  - Cloud Firestore (27 collections governed by `firestore.rules`) + Cloud Storage (`storage.rules`) for product API `/api/v1`.
  - In-memory TTL map (`MemoryWorkspaceStore`) or optional dedicated project transactional `FirestoreWorkspaceStore` for `/api/prototype`.

---

## 3. Architectural & Workflow Diagrams (Mermaid + Text Alternatives)

### 3.1 High-Level System Architecture
```mermaid
flowchart TB
    Commuter["Commuter / Institutional Browser"] -->|"HTTPS / Localhost"| Vite["React 19 Vite SPA (:5173) or Bundled Dist"]
    Commuter -->|"HTTP Cookie Sandbox"| ProtoUI["Standalone Prototype Dashboard (:8080/prototype)"]
    Vite -->|"/api/v1/* + Bearer JWT"| Express["Express API Server (src/app.ts)"]
    Vite -->|"/api/prototype/* + Cookie"| ProtoRouter["Prototype Router (src/prototype/routes.ts)"]
    ProtoUI -->|"/api/prototype/* + Cookie"| ProtoRouter
    Express --> Auth["Firebase Auth / Emulator (9099)"]
    Express --> Services["Domain Modules & Threat Fusion (src/modules, src/services)"]
    Services --> Firestore["Cloud Firestore & Rules (8080)"]
    Services --> Storage["Cloud Storage & Rules (9199)"]
    Services --> External["OSRM / Overpass / Open-Meteo / Google Maps Config"]
    ProtoRouter --> StateMachine["Deterministic State Machine (workspace.ts)"]
    StateMachine --> MemOrFS["MemoryWorkspaceStore or Isolated Firestore"]
    ProtoRouter --> Gemini["Optional Gemini Adapter (gemini.ts + sharp)"]
```
*Text alternative:* Browsers access either the React SPA (routes under `/`, `/dashboard`, `/institution`, `/demo`, `/evaluation`, `/docs`) or the standalone prototype page (`/prototype`). Requests to `/api/v1/*` pass through Firebase Auth JWT checks and RBAC middleware into Express services backed by Firestore and Storage rules. Requests to `/api/prototype/*` pass through an opaque `nirbhaya_sandbox` cookie into a deterministic in-memory or dedicated-Firestore workspace, calling Gemini only for optional civic draft extraction.

### 3.2 Frontend and Backend Interaction
```mermaid
sequenceDiagram
    actor User
    participant React as "React SPA (frontend/web)"
    participant Proxy as "Vite Proxy / Express Host"
    participant API as "Express Router (src/app.ts)"
    participant DB as "Firestore / Emulator"

    User->>React: Opens /dashboard or /institution/cases
    React->>API: GET /api/system/status (checks live API + DB)
    API->>DB: Read _system/health (4s timeout)
    DB-->>API: Document/Emulator status
    API-->>React: { api: "verified", database: "verified" }
    React->>API: Authenticated request (Authorization: Bearer JWT)
    API->>API: Verify JWT + accountStatus + Role middleware
    API->>DB: Query / Transactional write
    DB-->>API: Role-filtered documents
    API-->>React: Standardized JSON + x-correlation-id
```
*Text alternative:* The React client verifies system health via `/api/system/status`, attaches Firebase ID JWT tokens for protected `/api/v1/*` routes, and receives correlated JSON envelopes filtered by role and ownership.

### 3.3 Core Database Relationships (Firestore)
```mermaid
erDiagram
    USERS ||--o{ TRUSTED_CONTACTS : owns
    USERS ||--o{ TRUSTED_CIRCLES : groups
    USERS ||--o{ SAFETY_SESSIONS : starts
    USERS ||--o{ PRIVATE_EVIDENCE : stores
    USERS ||--o{ DELETION_JOBS : triggers
    SAFETY_SESSIONS ||--o{ LOCATION_UPDATES : logs
    SAFETY_SESSIONS ||--o{ EMERGENCY_ALERTS : triggers
    EMERGENCY_ALERTS ||--o{ ALERT_DELIVERIES : audits
    INFRASTRUCTURE_REPORTS ||--o{ REPORT_VERIFICATIONS : corroborates
    INFRASTRUCTURE_REPORTS ||--o| CIVIC_CASES : escalates_to
    CIVIC_ORGANISATIONS ||--o{ CIVIC_CASES : manages
    CONVERSATIONS ||--o{ MESSAGES : contains
```
*Text alternative:* Users own trusted contacts, circles, safety sessions, private evidence, and deletion jobs. Active safety sessions capture location updates and emit emergency alerts tracked by delivery records. Infrastructure reports gather community verifications and escalate to tenant-scoped civic cases under civic organisations.

### 3.4 Gemini Multimodal Draft Request Lifecycle
```mermaid
flowchart LR
    U["Commuter Input (EN/MR/HI Text + Optional Image)"] --> Z1["Zod draftRequestSchema Validation"]
    Z1 -->|Invalid Input| E400["400 Reject Before Network Call"]
    Z1 -->|Valid Image| Sharp["sharp: Decode, Strip EXIF, Resize <=1280px JPEG"]
    Z1 -->|Text Only| Prompt
    Sharp -->|Invalid Media| E400
    Sharp --> Prompt["Untrusted-Evidence System Instruction + JSON Schema"]
    Prompt -->|"HTTPS 12s Timeout, Temp 0.1"| API["Gemini generateContent API"]
    API -->|Timeout / 429 / 5xx| Fallback["503 Service Unavailable -> Manual Entry Flow"]
    API -->|finishReason != STOP or Schema Fail| E502["502 Unusable Draft -> Manual Entry Flow"]
    API -->|Valid JSON| Z2["Zod draftSchema Parse (category, summary, observation, unknowns)"]
    Z2 --> Preview["Return Editable Draft to Commuter (Human Review Required)"]
```
*Text alternative:* The sandbox adapter validates description bounds, strips image EXIF metadata and normalizes images to JPEG via `sharp`, sends bounded structured JSON output prompts with a 12-second timeout, validates returned JSON against `draftSchema`, and requires manual commuter review or seamless fallback to manual entry on any failure.

### 3.5 Voice-Processing Workflow (Prior-Work API — Scripted / Planned)
```mermaid
flowchart LR
    V["Voice Audio / Mic Input (Planned Opt-In)"] --> EP["POST /api/v1/ai/transcribe"]
    EP --> Current{"ElevenLabs Key & Live STT?"}
    Current -->|"Not Wired in Sandbox (Current)"| Sim["AIService.transcribeAudio -> Fixed 'simulated_speech_engine' Notice"]
    Current -->|"Future Planned Integration"| Eleven["Opt-In STT -> Transcript Preview"]
    Sim --> UI["VoiceChatDisclosure / AiCivicAndPrivacyPages (Explicitly Labelled Simulated)"]
```
*Text alternative:* Currently, audio UI controls (`VoiceChatDisclosure.tsx`) keep microphone access disabled (`simulated room`), and `/api/v1/ai/transcribe` returns a scripted stub labelled `simulated_speech_engine` until an opt-in, evaluated speech provider is connected.

### 3.6 Deterministic Emergency State Machine
```mermaid
stateDiagram-v2
    [*] --> Active : startJourney(shareWithFriend, shareRedWithParent)
    Active --> Active : heartbeat / check_in (resets checkInDueAt)
    Active --> ExpectedOffline : expected_shutdown (+30m grace window)
    ExpectedOffline --> Active : reconnect (resumes location if enabled)
    Active --> ConnectionLost : simulate_timeout (missed checkInDueAt)
    ConnectionLost --> Active : reconnect
    Active --> AlertYellow : manual yellow OR missed_check_in -> Friend (if consented)
    Active --> AlertRed : manual red -> Friend + Parent (strictly if opted-in)
    AlertYellow --> Acknowledged : friend acknowledge
    AlertRed --> Acknowledged : friend / parent acknowledge
    Active --> Ended : end (revokes active sharing)
    Active --> Expired : now >= expiresAt / simulate_expiry
    Ended --> [*]
    Expired --> [*]
```
*Text alternative:* A journey starts `active` with explicit friend and parent consent booleans. Heartbeats and check-ins advance deadlines; `expected_shutdown` suppresses false missed-check-in alarms for 30 minutes; missed check-ins or manual `yellow` triggers notify consented friends; `red` triggers notify friends and opted-in parents; `end` or timeout expiry revokes live access.

### 3.7 Device Heartbeat & Continuity Workflow
```mermaid
sequenceDiagram
    participant App as "Client / Simulated Handset"
    participant API as "EmergencyService / workspace.ts"
    participant Friend as "Authorized Trusted Friend"

    App->>API: startSession(clientPlatform: 'pwa')
    API-->>App: Warning: Browser freezes JS timers when minimized/locked
    loop Foreground Active
        App->>API: POST heartbeat (lat/lon quantized or lastLocationAt)
        API-->>App: locationState = CURRENT
    end
    App->>API: POST shutdown (planned metro tunnel / low battery)
    Note over API: Suppresses false alert until expectedOfflineUntil
    API--xApp: No heartbeat received beyond checkInDueAt + 15m
    API->>Friend: Yellow missed_check_in alert + LAST KNOWN timestamp/coords
```
*Text alternative:* Sessions explicitly warn PWA users about browser background throttling. Planned shutdowns pause timeout escalation, while unexpected silent timeouts past deadline expose only the timestamped last-known state to authorized friends—explicitly clarifying an offline phone cannot transmit live GPS.

### 3.8 Consent & Trusted-Contact Permissions Flow
```mermaid
flowchart TD
    User["Adult User"] -->|Configures Per Outing| Consent{"Consent Policy"}
    Consent -->|Private Outing| None["shareWithFriend: false, shareRedWithParent: false"]
    Consent -->|Friends First| FF["shareWithFriend: true, shareRedWithParent: false"]
    Consent -->|High Alert| HA["shareWithFriend: true, shareRedWithParent: true"]
    FF -->|Yellow Ping| FOnly["Friend Visible · Parent Denied (403/null)"]
    FF -->|Red SOS| FOnly
    HA -->|Yellow Ping| FOnly
    HA -->|Red SOS| Both["Friend + Parent Visible"]
    User -->|revoke_friend| Immediate["Immediate Access Termination for Friend"]
```
*Text alternative:* Adult commuters maintain independent friend and parent consent switches. Parent visibility is blocked on Yellow Pings and enabled on Red SOS only when explicitly toggled on, while friend revocation immediately clears friend access.

### 3.9 Civic Infrastructure Report Lifecycle
```mermaid
stateDiagram-v2
    [*] --> submitted : resident submits observation
    submitted --> reviewed : reviewer approves
    submitted --> rejected : reviewer rejects (note required)
    reviewed --> confirmed : neighbour corroborates
    confirmed --> assigned : ward officer claims
    assigned --> action_recorded : officer submits corrective note
    action_recorded --> resolved : independent reviewer verifies closure (updates Route View)
    resolved --> reopened : independent reviewer reopens
    reopened --> assigned : ward officer re-claims
    confirmed --> expired : retentionHours elapsed
    resolved --> expired : retentionHours elapsed
```
*Text alternative:* Reports progress sequentially across distinct accounts: `resident` submits -> `reviewer` approves -> `neighbour` corroborates -> `officer` assigns and records repair evidence -> `reviewer` independently verifies closure or reopens -> automatic expiry removes stale reports from route recommendations.

### 3.10 Institutional Tenant-Scoped Architecture
```mermaid
flowchart LR
    Reports["Anonymized Infrastructure Reports"] -->|"Moderator & Reviewer Verified"| Queue["Ward / Organization Case Queue (civicCases)"]
    Officer["Civic Agent (West Ward / Campus Admin)"] -->|"Tenant Check: orgId match"| Queue
    Outsider["Non-Member Agent (East Ward)"] -.->|"Denied (403 / null analytics)"| Queue
    Queue -->|"Corrective Action Recorded"| Audit["Independent Closure Audit & Aggregated Metrics"]
    Audit -->|"No Reporter PII or Private Notes"| Portal["/institution/dashboard & /api/v1/civic/dashboard"]
```
*Text alternative:* Verified civic reports enter anonymized organization queues (`civicCases`) isolated by ward/tenant ID. Non-member officers (`outsider`) see zero case timelines or analytics, and institutional portals aggregate closure counts without exposing reporter identities or private notes.

### 3.11 Dual-Target Deployment Architecture
```mermaid
flowchart LR
    GitHub["GitHub Source (Sushrut-Kale/metrodemo)"] --> StaticSPA["Vercel Hosting (frontend/web/dist SPA)"]
    GitHub --> CloudRun["Google Cloud Run (Dockerfile -> dist/prototype/server.js)"]
    GitHub --> Firebase["Firebase Gen 2 Functions (src/index.ts) + Hosting + Rules"]
    StaticSPA -->|HTTPS API + Auth| Firebase
    CloudRun -->|Optional Dedicated Project| IsolatedFS["Isolated Firestore TTL Store"]
```
*Text alternative:* The repository supports three deployment paths from one codebase: Vercel static SPA for the product frontend, a lean Cloud Run Docker container for the standalone public sandbox, and Firebase Cloud Functions Gen 2 (`asia-south1`) with Security Rules for the full authenticated ecosystem.

---

## 4. Architectural Design Decisions & Trade-Offs

- **Why Separate `/api/prototype` from `/api/v1`?** Judges and external reviewers must verify an interactive report-to-closure flow immediately without creating Firebase credentials or risking production user collections. Isolating the sandbox cookie router preserves security invariants in `firestore.rules`.
- **Why Server-Enforced State Transitions Over AI Agents?** Leaving SOS alerts or ward closures to LLM reasoning risks hallucinations or prompt-injection bypasses (`CIVIC-019` in SafetyBench tests this attack). Gemini only produces drafts; TypeScript state tables enforce every transition and role guard.
- **Why Heuristic Fusion + Weighted Sum Instead of Uncalibrated Black-Box Neural Inference?** Explainable factor breakdowns (`modelA`, `modelB`, `modelC`, `modelEnv` + top contributing percentages) let users see *why* a corridor scored AMBER or UNKNOWN (`< 0.3` coverage), avoiding false confidence.
- **Scalability & Failure Modes:**
  - `MemoryWorkspaceStore` caps concurrent demo workspaces at `500` (`503`) to prevent memory exhaustion; multi-instance Cloud Run scaling requires enabling transactional `FirestoreWorkspaceStore` + Firestore TTL cleanup on `deleteAfter`.
  - Gemini or Overpass/OSRM network stalls trigger strict timeouts (e.g., `12s` on Gemini) with graceful manual/synthetic fallback instead of blocking submissions.
  - Web browser PWAs cannot maintain continuous GPS polling when backgrounded or powered off; Nirbhaya records `trackingLimitationNotice` verbatim on session documents rather than hiding OS limits.
