# NIRBHAYA — FINAL API DOCUMENTATION SPECIFICATION

**Document Version**: 1.0.0 (Phase 13 Final Productisation)  
**Base URL**: `/api/v1`  
**Authentication**: HTTP Bearer Token (`Authorization: Bearer <FIREBASE_ID_TOKEN>`)  
**Standard Envelope**: All endpoints return unified JSON structures with request correlation IDs.

---

## 1. STANDARDIZED API RESPONSE ENVELOPES

### Success Response Envelope (HTTP 200, 201)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation completed successfully",
  "data": { ... },
  "timestamp": "2026-12-01T01:10:00.000Z",
  "correlationId": "corr_c8f2a1b9-3d4e"
}
```

### Error Response Envelope (HTTP 400, 401, 403, 404, 409, 429, 500)
```json
{
  "success": false,
  "statusCode": 403,
  "error": "Forbidden",
  "message": "Not authorized to access raw user safety session",
  "code": "SESSION_FORBIDDEN",
  "timestamp": "2026-12-01T01:10:00.000Z",
  "correlationId": "corr_c8f2a1b9-3d4e"
}
```

---

## 2. COMPREHENSIVE ENDPOINT CATALOG

### 2.1 System Observability & Health
- `GET /health`: Operational health check distinguishing process, Firestore, queue, and external integrations without leaking secrets.
- `GET /api/v1/health`: Mounted v1 alias for automated platform monitoring.

### 2.2 Authentication & User Lifecycle (`/api/v1/users`)
- `POST /profile`: Create authenticated profile (enforces `roles: ['user']`, `karma <= 10`).
- `GET /me`: Retrieve authenticated user profile and privacy presets.
- `PATCH /me`: Update profile fields (client cannot update roles, verification, or karma).
- `DELETE /me`: Request durable account deletion and 48-hour physical data erasure.
- `GET /me/deletion-status`: Check status of pending/completed data erasure job.
- `POST /block`: Block another user from interactions and direct messaging.
- `POST /report`: File user moderation report against offensive behavior.

### 2.3 Trusted Contacts & Circles (`/api/v1`)
- `POST /contacts`: Add trusted emergency guardian.
- `GET /contacts`: List authorized contacts (moderator access strictly blocked).
- `PATCH /contacts/:id`: Update guardian permissions (`canReceiveSOS`, `canViewLocationOnRed`).
- `DELETE /contacts/:id`: Remove trusted contact.
- `POST /circles`: Create contact group (e.g., Campus, Family).
- `GET /circles`: List user circles.

### 2.4 Safety Sessions & Location Telemetry (`/api/v1/safety`)
- `POST /sessions`: Start safety journey (accepts `clientPlatform: 'pwa' | 'native'`, sets PWA notice).
- `POST /sessions/:id/heartbeat`: Send GPS ping (evaluates `locationState: 'CURRENT' | 'STALE' | 'BACKGROUND_RESTRICTED'`).
- `POST /sessions/:id/checkin`: Extend journey or confirm safe arrival.
- `POST /sessions/:id/shutdown`: Record intentional low-battery device shutdown.
- `POST /sessions/:id/end`: Complete journey and revoke public sharing token.
- `POST /escalate`: Scheduled worker evaluating missed check-ins and escalating to Red SOS.

### 2.5 Emergency SOS Subsystem (`/api/v1/sos`)
- `POST /`: Trigger Emergency SOS (`amber` or `red`). Evaluates deterministically in $< 15\text{ ms}$, enforces idempotency, enqueues notifications with `PROVIDER_ACCEPTED` status.
- `GET /:id`: Retrieve alert details (owner and authorized contacts only).
- `POST /:id/acknowledge`: Guardian handset device ACKs alert -> sets status to `DEVICE_ACKNOWLEDGED`.
- `POST /:id/cancel`: Cancel alert with required reason -> broadcasts All-Clear advisory.

### 2.6 Incident & Civic Infrastructure Reporting (`/api/v1/reports`)
- `POST /`: Submit crowdsourced hazard report (dark stretch, broken light, deserted underpass).
- `GET /nearby`: Retrieve nearby infrastructure reports within radius.
- `POST /:id/verify`: Community verification upvote/downvote on reported hazard.
- `POST /evidence`: Upload encrypted private incident evidence to isolated vault.

### 2.7 Maps & Verified Helplines (`/api/v1/maps`)
- `GET /nearby`: Query verified police stations, one-stop centers, and 24/7 emergency helplines.
- `GET /routes`: Compare walking routes with amenities and immutable safety disclaimers.

### 2.8 AI Services & Multilingual Assist (`/api/v1/ai`)
- `POST /translate`: Fast translation of safety text between English, Hindi, and Marathi.
- `POST /moderate`: Automated community text safety moderation.
- `POST /structure-report`: Parse natural language speech transcript into categorized civic report.

### 2.9 Threat Intelligence & Alert Preferences (`/api/v1/threat`)
- `POST /assess`: Calculate multi-model weighted threat assessment (returns `UNKNOWN` on low coverage).
- `GET & PATCH /alert-preferences`: Manage quiet hours, minimum severity thresholds, and cooldowns.
- `POST /alerts/:id/feedback`: Record genuine volunteer feedback (`helpful`, `unnecessary`, `false_alarm`).

### 2.10 Pilot Corridor Supervision (`/api/v1/pilot`)
- `GET /areas`: List 5 designated Pune pilot corridor bounding boxes.
- `POST /participants/register`: Enroll participant with mandatory explicit research consent.
- `GET /overview`: Supervisor overview segregating `REAL_OPERATIONAL_DATA` and `STATIC_REFERENCE_DATA`.
- `GET /model-monitor`: 3-tier disaggregated ML monitoring metrics.
