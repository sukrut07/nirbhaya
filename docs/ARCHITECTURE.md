# Architecture

Nirbhaya has a standalone prototype and a separate prior-work application. The prototype serves the reporting workspace, evaluation page and sandbox API in one Express process.

```mermaid
flowchart LR
    B[Browser workspace] --> A[Express prototype API]
    A --> V[Runtime validation and synthetic role policies]
    V --> M[In-memory store or dedicated Firestore]
    V --> D[Deterministic report and journey events]
    V --> G[Gemini structured civic draft]
    G --> B
    R[Feature and run evidence] --> E[Public evaluation]
```

Use `src/prototype/server.ts` for the isolated deployment. `routes.ts` handles workspace cookies, readiness and published evidence. `workspace.ts` validates report state transitions, role permissions and journey consent. `store.ts` implements an in-memory store and an optional transactional Firestore store. `gemini.ts` handles normalized media and runtime-validated JSON. The prototype keeps short-lived state using an opaque workspace ID. A user can reset the workspace and delete a report or note. Route summaries show only reviewed observations with independent confirmation.

The dashboard entry point is [workspace.mjs](../frontend/dashboard/workspace.mjs). Reports, route observations and journey controls have separate modules in the same directory. They share a same-origin API client and DOM helpers. `npm run build:dashboard` produces the browser script served at `/prototype-assets/workspace.js`.

The prior-work entry point is `src/index.ts`, with domain routers under `src/modules/`. Its production-like Firebase clients and notifications are not mounted by the standalone prototype. Keep public evidence separate from the legacy pilot telemetry.
