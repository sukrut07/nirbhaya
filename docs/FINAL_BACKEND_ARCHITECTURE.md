# NIRBHAYA — FINAL BACKEND ARCHITECTURE SPECIFICATION

**Document Version**: 1.0.0 (Phase 13 Final Productisation)  
**Region**: `asia-south1` (Mumbai, India)  
**Primary Runtime**: Node.js 20 LTS (TypeScript 5.7+ Strict Mode)  
**Status**: `IMPLEMENTED` & `TESTED LOCALLY` | `EMULATOR VERIFIED` | Live GCP Staging `NOT VERIFIED (Unprovisioned)`

---

## 1. ARCHITECTURAL OVERVIEW

NIRBHAYA is an enterprise-grade, women-centric community, mobility, and personal safety backend. It implements a layered, domain-driven architecture hosted on Google Cloud Platform and Firebase, designed to guarantee strict determinism for emergency operations while isolating sensitive personal telemetry.

```mermaid
flowchart TD
    Client["Mobile PWA / Native Client"] --> CDN["Firebase Hosting (SSL / Caching)"]
    CDN -->|Rewrites /api/**| CloudFn["Cloud Functions Gen 2 (asia-south1)"]
    
    subgraph ExpressLayer ["Express Layer (src/app.ts)"]
        SecHeaders["Security Middlewares (Helmet, CORS)"]
        TraceMiddle["Correlation ID Tracing"]
        RateLimits["Layered Rate Limiters (User-Keyed)"]
        AuthGuard["Firebase Auth Guard (Token Verifier)"]
        ZodGuard["Zod Input Validation Schemas"]
        Routers["Domain API Routers"]
    end
    
    CloudFn --> SecHeaders --> TraceMiddle --> RateLimits --> AuthGuard --> ZodGuard --> Routers
    
    subgraph DomainServices ["Application Services Layer (src/services)"]
        EmergencySvc["Emergency & SOS Engine (Deterministic)"]
        SafetySessSvc["Safety Journey State Manager"]
        DataErasureSvc["Data Erasure & 48h Purge Worker"]
        PilotPlatformSvc["Pilot Corridor Supervisor"]
        PersonalizedAlerts["Personalized Safety Alerts Engine"]
        ThreatFusion["Threat Fusion Engine (AI Weighted)"]
        NotifSvc["Notification Dispatcher (FCM / SMS Gateway)"]
    end
    
    Routers --> DomainServices
    
    subgraph Persistence ["Persistence & External Infrastructure"]
        Firestore[("Cloud Firestore (asia-south1)")]
        Storage[("Cloud Storage (Private Evidence)")]
        SecretMgr["Secret Manager"]
        FCM["Firebase Cloud Messaging"]
        OpenMeteo["Open-Meteo REST API"]
        OSM["OpenStreetMap Overpass API"]
        NCRB["NCRB 2022 District Records"]
    end
    
    EmergencySvc --> Firestore
    EmergencySvc --> NotifSvc
    NotifSvc --> FCM
    DataErasureSvc --> Firestore
    DataErasureSvc --> Storage
    SafetySessSvc --> Firestore
    ThreatFusion --> OpenMeteo
    ThreatFusion --> OSM
    ThreatFusion --> NCRB
```

---

## 2. LAYERED ARCHITECTURAL RESPONSIBILITIES

The backend strictly enforces 10 architectural layers:

1. **Routes (`src/modules/*/*.routes.ts`)**: HTTP path routing, middleware mounting, and parameter binding. Contains zero business logic.
2. **Controllers (`src/modules/*/*.controller.ts`)**: Extracts parameters, calls Zod schemas, delegates to services, and formats standard JSON envelopes. Does not directly query the database.
3. **Validation Schemas (`src/validators/*.ts`)**: Zod schemas validating request body, query parameters, coordinate ranges, and enum variants.
4. **Application Services (`src/services/*.ts`, `src/modules/*/*.service.ts`)**: Pure business logic, workflow execution, state transitions, and coordination. Free of Express `req`/`res` dependencies.
5. **Data Access Layer (`src/config/firebase.ts`)**: Firestore and Storage client access via Firebase Admin SDK.
6. **Infrastructure Adapters (`src/services/openMeteo.service.ts`, `src/services/overpass.service.ts`)**: External API communication wrapped in timeouts, exponential retries, and offline fallbacks.
7. **Shared Types (`src/types/*.ts`)**: Canonical TypeScript interfaces for Firestore documents, user profiles, location snapshots, and API contracts.
8. **Middleware (`src/middleware/*.ts`)**: Correlation IDs, token verification, role-based authorization, rate limiting, and global error handling.
9. **Configuration (`src/config/*.ts`)**: Environment variable parsing, Secret Manager resolution, and Firebase SDK initialization.
10. **Background Workers (`src/services/dataErasure.service.ts`)**: Asynchronous, retryable task execution (scheduled missed check-in auto-escalations and 48-hour physical data erasure).

---

## 3. STRICT SYSTEM INVARIANTS

1. **Emergency SOS Independence**: The emergency SOS pipeline has **ZERO dependencies** on Vertex AI, Gemini, Threat Fusion, Open-Meteo, or Overpass. It executes purely via deterministic database operations and notification fanouts in $< 15\text{ ms}$.
2. **Telephony Air-Gap**: The backend **never places automated phone calls or dispatches automated SMS to emergency services (112, 181)**. In-app emergency dialers invoke device dialer links (`tel:112`), requiring human user confirmation.
3. **Spatial Discretization**: Coordinates are quantized to 3 decimal places (~110m grid) for public and supervisor aggregation. Certified differential privacy is NOT claimed.
4. **PWA Foreground Limitation**: The backend explicitly represents browser background limitations with `locationState: 'BACKGROUND_RESTRICTED'` and `STALE` transitions.
5. **Truthful Notification Progression**: Backend enqueue is explicitly recorded as `NOTIFICATION_QUEUED`, gateway acceptance as `PROVIDER_ACCEPTED`, and user handset receipt as `DEVICE_ACKNOWLEDGED`.
