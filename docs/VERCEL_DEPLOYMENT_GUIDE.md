# NIRBHAYA — Vercel Frontend Deployment Guide

This guide covers deploying **only the NIRBHAYA web frontend** (`frontend/web`) to **Vercel** as a Vite + React + TypeScript Single Page Application (SPA). The backend API, Cloud Functions, Firestore, and Cloud Run sandbox remain separate and are **not** deployed to Vercel.

---

## 1. Vercel Project Configuration

| Setting | Value | Notes |
| --- | --- | --- |
| **Root Directory** | `frontend/web` | Critical: points Vercel to `frontend/web/package.json` and `frontend/web/vercel.json` instead of the backend root. |
| **Framework Preset** | `Vite` | Auto-detected from `frontend/web/package.json` and enforced in `frontend/web/vercel.json`. |
| **Node.js Version** | `24.x` | Configured via `"engines": { "node": "24.x" }` in `frontend/web/package.json` (verified on Node v24.18.1). |
| **Install Command** | `npm ci` | Uses `frontend/web/package-lock.json` cleanly without installing backend dependencies. |
| **Build Command** | `npm run build` | Executes `tsc -b && vite build` inside `frontend/web`. |
| **Output Directory** | `dist` | Relative to `frontend/web` (`frontend/web/dist`). |

> **Important:** Because `frontend/web/vercel.json` already specifies `framework`, `installCommand`, `buildCommand`, `outputDirectory`, SPA `rewrites`, and security `headers`, leave the Vercel Dashboard build/output overrides at their defaults once **Root Directory** is set to `frontend/web`.

---

## 2. SPA Routing & Security Headers

React Router (`BrowserRouter` in `frontend/web/src/App.tsx`) uses client-side history routing (`/dashboard/explore`, `/dashboard/emergency`, `/institution/cases`, `/demo`, `/evaluation`, etc.).

`frontend/web/vercel.json` configures:
- **SPA Rewrite:** Application routes fall back to `/index.html`. The sitemap path returns a missing resource when the canonical origin has not been configured.
- **Asset Caching:** Immutable 1-year `Cache-Control` on `/assets/(.*)`.
- **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 3. Environment Variables (Preview & Production)

Configure these in **Vercel Project → Settings → Environment Variables**.

> **Security Rule:** Every `VITE_*` variable is compiled into browser-accessible JavaScript. **Never** add private `GEMINI_API_KEY`, SMS gateway keys, or Firebase service-account JSON credentials to Vercel `VITE_*` variables.

### Required for Live Backend & Auth Integration
| Variable | Purpose | Example Value |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Public HTTPS origin of the separately hosted NIRBHAYA backend (no trailing slash). Must **not** be `localhost`/`127.0.0.1` in production. | `https://api.your-domain.example` |
| `VITE_FIREBASE_API_KEY` | Public Firebase Web App API key (from Firebase Console → Project Settings → Web App). | `AIza...` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain for your project. | `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID. | `your-project-id` |

### Optional Variables
| Variable | Purpose | Default / Example |
| --- | --- | --- |
| `VITE_PUBLIC_SITE_URL` | Canonical HTTPS origin of the React site. Generates absolute sitemap URLs at build time. | `https://your-site.example` |
| `VITE_SANDBOX_URL` | URL of the standalone civic sandbox. The React `/demo` page links to this URL when the sandbox API is on a separate origin. | `https://sandbox.example.com/dashboard` |
| `VITE_FIREBASE_ENABLE_GOOGLE_AUTH` | Shows Google sign-in after enabling the Google provider in Firebase Authentication and authorizing the frontend domain. | `false` |
| `VITE_FIREBASE_USE_EMULATORS` | Must be `false` (or omitted) on Vercel. Only set `true` during local emulator development. | `false` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional Firebase Web SDK storage bucket identifier. | `your-project-id.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional Firebase Web SDK sender ID. | `1234567890` |
| `VITE_FIREBASE_APP_ID` | Optional Firebase Web App ID. | `1:123456:web:abc` |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional HTTP-referrer-restricted Google Maps JavaScript browser key. OpenStreetMap/Leaflet works without any key. | Restrict to `https://*.vercel.app/*` and custom domains |

---

## 4. Backend Separation & CORS Requirements

Because the Vercel domain (`https://<project>.vercel.app`) is separate from your backend origin:

1. **Backend CORS (`ALLOWED_ORIGINS`):** Add your Vercel production URL and preview domains to the backend's `ALLOWED_ORIGINS` environment variable (the frontend client sends `credentials: 'include'`, so wildcard `*` cannot be used with credentialed requests).
2. **Firebase Authorized Domains:** In **Firebase Console → Authentication → Settings → Authorized domains**, add your Vercel production domain (`your-app.vercel.app` and any custom domain).
3. **Google Maps Key Restrictions (if using `VITE_GOOGLE_MAPS_API_KEY`):** Restrict the browser key in Google Cloud Console to **Maps JavaScript API** and **HTTP referrers** matching your Vercel domains.
4. **Standalone / Unconnected Backend Behavior:** If `VITE_API_BASE_URL` is omitted on Vercel, static/public pages, Leaflet/OpenStreetMap maps, OSRM/Nominatim lookups, 3D WebGL view, charts, and direct `tel:112`/`tel:181` links work; authenticated persistence, journeys, SOS dispatch, civic submissions, and AI endpoints clearly report service unavailability instead of falsely succeeding.
5. **Cross-Site Sandbox (`/demo`, `/api/prototype/*`):** The isolated prototype router in [`src/prototype/routes.ts`](../src/prototype/routes.ts) enforces same-origin `Sec-Fetch-Site` protection (`403 Cross-site sandbox requests are disabled`) and `SameSite=Strict` cookies; interactive `/api/prototype/*` mutations are intended for same-origin Cloud Run or local hosting rather than cross-domain Vercel calls.

---

## 5. GitHub & Vercel Deployment Steps

### Preview & Production via GitHub Integration
1. Push your branch to GitHub.
2. Open **Vercel Dashboard → Add New… → Project** and import the GitHub repository.
3. Set **Root Directory** to `frontend/web` (click **Edit** next to Root Directory).
4. Confirm **Framework Preset** detects `Vite`.
5. Add the **Environment Variables** listed in Section 3 for **Production** and **Preview**.
6. Click **Deploy**.
   - Pull requests and non-production branches automatically create **Preview Deployments**.
   - Merges to the production branch (`main`) automatically trigger **Production Deployments**.

### Deploying via Vercel CLI (Optional)
```bash
# Run from the frontend/web directory (or link project with Root Directory = frontend/web)
cd frontend/web
npx vercel            # Creates a Preview deployment
npx vercel --prod     # Promotes/deploys to Production
```

---

## 6. Post-Deployment Verification Checklist

1. Open `/` and confirm hero, navigation, dark/light theme, and language switcher render without console errors.
2. Navigate directly to nested routes and press **Browser Refresh (`F5`)**:
   - `/dashboard`
   - `/dashboard/explore`
   - `/dashboard/emergency`
   - `/institution/dashboard`
   - `/demo`
3. Verify OpenStreetMap renders on `/dashboard/explore` and direct `tel:112` / `tel:181` links are present.
4. If `VITE_API_BASE_URL` is connected: verify `/evaluation` shows live API status and sign-in succeeds via Firebase Auth.
5. If `VITE_API_BASE_URL` is **not** set: confirm dashboard banners and SOS modal report backend unavailability accurately rather than falsely claiming success.

---

## 7. Troubleshooting

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| `EBADENGINE` (`required: { node: '24.x' }, current: v26.x`) | Vercel ran from `.` and picked Node 26 via root `package.json` (`>=22.19.0`) | Set **Root Directory = `frontend/web`** (and/or **Node.js Version = `24.x`** in Vercel Project Settings → Build and Deployment). `frontend/web/.nvmrc` (`24`) and `frontend/web/package.json` (`24.x`) are aligned. |
| `npm --prefix frontend/web ci` fails with `can only install with an existing package-lock.json` | Root `vercel.json` used `npm --prefix` instead of `cd frontend/web`, or Vercel Root Directory is `.` | Ensure root `vercel.json` uses `cd frontend/web && npm ci --include=dev` (or better, set Vercel **Root Directory** to `frontend/web` so [`frontend/web/vercel.json`](file:///s:/metrodemo/frontend/web/vercel.json) runs `npm ci` directly inside `frontend/web`). |
| `Unknown env config "cache-dir"` warning in Vercel logs | Vercel's build container injects `npm_config_cache_dir` env config; not present in this repository | Benign Vercel runner warning (no `.npmrc` or `cache-dir` config exists in this repository). |
| `Warning: Detected engines node >=22.19.0` followed by `sh: line 1: vite: command not found` (`127`) | Vercel **Root Directory** is `.` (reading root `package.json`, which lacks `vite`) instead of `frontend/web`, or `NODE_ENV=production` is set in Vercel env vars causing `npm ci` to skip `devDependencies` | Set Vercel **Root Directory** to `frontend/web` (or keep root `vercel.json` which delegates to `frontend/web`), and ensure `NODE_ENV` is **not** manually set to `production` in Vercel Environment Variables (`vite build` uses production mode automatically). |
| Build fails installing Playwright / `sharp` / `firebase-tools` | Vercel **Root Directory** is set to `.` instead of `frontend/web` | Change Root Directory to `frontend/web` in Vercel Project Settings and redeploy. |
| Refresh on `/dashboard/explore` returns `404` | `frontend/web/vercel.json` is not being read because Root Directory is wrong | Ensure Root Directory is `frontend/web` and `frontend/web/vercel.json` is committed. |
| API requests return `503 Backend API is not configured` | `VITE_API_BASE_URL` missing or pointing to `localhost`/`127.0.0.1` | Set `VITE_API_BASE_URL` to your public HTTPS backend URL in Vercel Environment Variables and redeploy. |
| Browser blocks API calls with CORS error | Vercel domain missing from backend `ALLOWED_ORIGINS` | Add `https://<your-app>.vercel.app` to backend `ALLOWED_ORIGINS` (comma-separated, no trailing slash). |
| Firebase Auth fails with `auth/unauthorized-domain` or `127.0.0.1:9099` | Vercel domain not authorized in Firebase Console, or `VITE_FIREBASE_USE_EMULATORS` / keys misconfigured | Add your Vercel domain in Firebase Auth → Authorized domains, set `VITE_FIREBASE_USE_EMULATORS=false`, and verify public `VITE_FIREBASE_*` keys. |

## Crawler and evaluation files

The React build serves `/llms.txt`, `/llms-full.txt`, `/robots.txt`, `/robot.md`, and `/evidence-summary.md` without requiring the API. Set `VITE_PUBLIC_SITE_URL` on the public frontend deployment to emit `/sitemap.xml` with that site's public URLs. Leave it unset for local builds or previews without a canonical origin. The separate sandbox uses its own `PUBLIC_BASE_URL`.

The text index, reading guide and crawler guide are stored at the repository root. For a project with Root Directory set to `frontend/web`, enable **Include source files outside of the Root Directory in the Build Step**. [Vercel monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq)

The project index links to the demo, feature register, rubric alignment, and recorded results. The evaluation brief distinguishes the synthetic workflow, reproducible checks, and pending deployment evidence. Discovery metadata helps readers find the material.
