# Nirbhaya — Reproducible Walkthrough & Demo Guide

All Nirbhaya demonstrations use **fictional accounts, synthetic corridors, and explicit simulation controls**. **Zero real emergency SMS, voice calls, carrier pings, or 112 police dispatches ever execute during demonstrations.**

---

## Prerequisites & Startup

### Mode A: Full React 19 + Express + Firebase Emulator Environment (Recommended for Full Tour)
```sh
npm ci
npm --prefix frontend/web ci
npm run build:all
npm run dev
```
- **Product React Site:** `http://localhost:5173/`
- **Express Backend:** `http://127.0.0.1:8082/`
- **Seeded Login Credentials on `/login`:** Click **Demo Commuter** (`Aarohi Deshmukh`) or **Demo Civic Steward** (`Kiran Joshi`), or jump straight to `http://localhost:5173/demo` for the isolated civic sandbox.

### Mode B: Standalone Zero-Dependency Sandbox Container (`:8080`)
```sh
npm ci
npm run build
npm run start:prototype
```
Open **`http://localhost:8080/prototype`** and **`http://localhost:8080/evaluation`**.

---

## Scenario A — Multimodal Report → Multi-Role Closure → Route Update (P0)

Demonstrates closed-loop civic accountability across five separated actors (verified end-to-end by [browser-tests/prototype.spec.ts](browser-tests/prototype.spec.ts) and [scripts/verify-web-browser.mjs](scripts/verify-web-browser.mjs)).

1. Open **`http://localhost:5173/demo`** (or **`http://localhost:8080/prototype`**).
2. Click **Load sample** (optionally switch locale to **Marathi `mr`**, **Hindi `hi`**, or **English `en`**).
   - If `GEMINI_API_KEY` and `PROTOTYPE_GEMINI_MODEL` are configured on the server, click **Generate draft** to retrieve a structured JSON draft (`category`, `summary`, `observation`, `unknowns`).
   - Otherwise—or whenever you wish to edit—adjust fields manually and submit (**Submit to sandbox queue** / **Submit report for review**).
   - **Result:** Status starts as **`submitted`** (*Pending review*); non-resident actors cannot yet publish it to routes.
3. Switch actor selector (`Synthetic account`) to **`reviewer`** (`Isha · independent West ward reviewer`) → click **Approve observation** (`reviewed`).
4. Switch to **`neighbour`** (`Meera · community verifier`) → click **Confirm observation** (`confirmed`).
5. Switch to **`outsider`** (`Dev · East ward officer`) → verify **tenant isolation**: `caseTimeline` and ward analytics remain hidden, and officer actions are rejected (`403`).
6. Switch to **`officer`** (`Kiran · West ward officer`) → click **Assign case** (`assigned`), enter corrective evidence (e.g., `"Sample municipal repair evidence."`), and click **Record corrective action** (`action_recorded`). Observe that the officer **cannot** verify closure themselves.
7. Switch back to **`reviewer`** (`Isha`) → enter independent inspection note (`"Independent sample inspection completed."`) and click **Verify closure** (`resolved`).
8. Inspect the **Route preference** / **Route observations** cards:
   - `"All"` / `"Access"` shows **Closure verified** (`Independently resolved`).
   - Filter by **`Lighting`** → explicitly displays **`Unknown · No current verified observation`** (`never "Safe"`).
9. Switch to **`resident`** and click **Simulate report expiry** → stale observation leaves route cards (`3 of 3 Unknown`). Delete report via **Delete report** cleanly.

---

## Scenario B — Consent-First Private Outing, Offline Grace Window & Last-Known State

Demonstrates privacy-first circles without parental over-sharing or silent surveillance ([scripts/verify-web-browser.mjs](scripts/verify-web-browser.mjs) + [tests/prototype.test.ts](tests/prototype.test.ts)).

1. On **`http://localhost:5173/demo`** (as `resident`), check **Share with trusted friend** (`shareWithFriend: true`) and leave **Share Red SOS with parent** **unchecked** (`shareRedWithParent: false`).
   - *(On the Landing Page `/`, you can also toggle the interactive **Trusted-Circle Consent Simulator** presets: `Friends First`, `Private Outing`, `Red SOS Escalation`.)*
2. Save a fictional **Private practice note** → switch to `officer` or `neighbour` and confirm the private note is **completely absent** (`null`).
3. Click **Start Journey**, then click **Expected offline** (or exercise via `/api/prototype/journey/action`) to simulate planned tunnel/low-battery loss; simulated timeout within the grace window does not trigger a false panic alert.
4. Click **Yellow Ping** → **`Simulated Yellow Ping recorded`**.
5. Switch actor to **`parent`** → confirms `No simulated journey is visible to this account.`
6. Switch actor to **`friend`** → sees timestamped `lastLocationAt` and pending `yellow` alert → clicks **Acknowledge latest alert** → **Confirm receipt**.
7. Switch back to **`resident`** and click **Revoke friend access** (`revoke_friend`) → switch to **`friend`** and confirm visibility immediately disappears.

---

## Scenario C — Multilingual Support, Voice Room Disclosure & Product Dashboard

Demonstrates EN/MR/HI localization, honest voice simulation, and authenticated prior-work product workflows.

1. On **`http://localhost:5173/`**, interact with the **Three.js 3D Mobility Scene** (drag to orbit, toggle `Circles` / `Corridors` / `Pause`), hover desktop cards for CSS 3D tilt, and switch UI language (`Language` dropdown) between **English**, **मराठी (`mr`)**, and **हिन्दी (`hi`)**—verifying `<html lang>` updates and persistence across reloads.
2. Navigate to **`http://localhost:5173/login`** and click **Demo Commuter** → opens **`/dashboard`** (`Welcome back, Aarohi Deshmukh`).
3. On **`/dashboard/messages`**, open **Voice room preview** → verifies explicit notice: `"Simulated room. Audio and microphone access are off."` (live ElevenLabs voice pipeline requires API provisioning).
4. On the bottom floating **SafetyDock** (`Red SOS` / `Yellow Ping`), confirm contact toggles make **zero** background `/api/v1/sos` requests and expose user-controlled `tel:181`, `tel:112`, and `sms:?body=...` links only.

---

## Scenario D — Dual-Engine Map Explorer, Threat Radar & Institutional Console

1. Navigate to **`http://localhost:5173/dashboard/explore`**.
2. Switch between map modes: **OpenStreetMap** (Leaflet markers + corridors) ↔ **Google Maps** (runs `initGoogleMaps()` checking `/api/system/maps-config`; falls back gracefully with exact status when no browser key is supplied) ↔ **3D Orbit** (interactive orbital scene).
3. Click **Enable location** (explicit opt-in; geolocation never starts unprompted) to update nearby amenities via quantized coordinates (`/api/v1/threat/nearby`).
4. Toggle **Threat Factor Radar** (`Lighting & Access`) and switch between **Chart** and accessible **Table** views.
5. Navigate to **`http://localhost:5173/institution/dashboard`**, click **Switch to Demo Civic Steward**, inspect **Civic Cases** (`CIVIC-402188`), Recharts analytics charts, and toggle **Dark mode** (`rgb(24, 17, 45)` surface contrast).
6. Open **`http://localhost:5173/evaluation`** (and click **Run check**) to inspect live API/DB verification, Recharts evidence breakdown, and all 24 canonical capabilities.

---

## Captured Visual Verification Artifacts

Playwright browser verification saves updated renders under `artifacts/web-screenshots/`:
- Hero 3D & Landing Desktop: [00-landing-hero.png](artifacts/web-screenshots/00-landing-hero.png) · [01-landing-desktop.png](artifacts/web-screenshots/01-landing-desktop.png)
- Consumer Dashboard & Map Explorer: [02-dashboard-desktop.png](artifacts/web-screenshots/02-dashboard-desktop.png) · [03-map-and-radar-desktop.png](artifacts/web-screenshots/03-map-and-radar-desktop.png)
- Sandbox & Dark Institutional View: [04-demo-sandbox.png](artifacts/web-screenshots/04-demo-sandbox.png) · [05-institution-dark.png](artifacts/web-screenshots/05-institution-dark.png)
- Mobile (`390px`) & Safety Drawer: [06-landing-mobile.png](artifacts/web-screenshots/06-landing-mobile.png) · [07-dashboard-mobile.png](artifacts/web-screenshots/07-dashboard-mobile.png) · [13-safety-drawer.png](artifacts/web-screenshots/13-safety-drawer.png) · [14-nearby-mobile.png](artifacts/web-screenshots/14-nearby-mobile.png)
