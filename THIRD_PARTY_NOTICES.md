# Third-Party Notices & Attributions

Nirbhaya uses open-source libraries, web fonts, mapping tiles/SDKs, and local agent skills under their respective licenses. Third-party components retain their original copyrights and are not claimed as original research. Original Nirbhaya project assets remain governed by [LICENSE](LICENSE) (`UNLICENSED`).

---

## 1. Core Application Frameworks & Libraries

Derived from [package.json](package.json) and [frontend/web/package.json](frontend/web/package.json):

| Category | Packages & Approximate Versions (See Lockfiles) | License | Role in Nirbhaya |
| --- | --- | --- | --- |
| **UI Runtime & Routing** | `react` (`^19.1.0`), `react-dom` (`^19.1.0`), `react-router-dom` (`^7.6.0`), `@tanstack/react-query` (`^5.76.1`), `react-hook-form` (`^7.56.4`), `@hookform/resolvers` (`^5.0.1`) | MIT | Product SPA views, routing, query caching, and validated forms |
| **Styling & Design Primitives** | `tailwindcss` (`^4.1.7`), `@tailwindcss/vite` (`^4.1.7`), `@radix-ui/react-dialog`, `@radix-ui/react-switch`, `@radix-ui/react-tabs`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` | MIT / ISC | Light/dark token styling, accessible primitives, crisp UI iconography |
| **3D Graphics & Motion** | `three` (`^0.187.0`), `motion` (`^12.12.1`), `gsap` (`^3.15.1`) | MIT (GSAP Standard No-Charge / GSAP License) | Interactive WebGL hero scene (`Hero3DMobilityScene.tsx`), reduced-motion animations |
| **Charts & QR Rendering** | `recharts` (`^3.1.2`), `qrcode.react` (`^4.2.0`) | MIT / ISC | Evaluation charts, threat radar, institutional analytics |
| **Maps & Geodata** | `leaflet` (`^1.9.4`), `react-leaflet` (`^5.0.0`), `@types/leaflet`, Google Maps JavaScript SDK (loaded optionally at runtime from `maps.googleapis.com`), OpenStreetMap contributors / Nominatim / OSRM | BSD-2-Clause (`leaflet`), ODbL (OpenStreetMap map data), Google Maps Platform Terms | Corridor visualization, opt-in nearby exploration, 3-way map switcher |
| **Backend & Validation** | `express` (`^4.21.2`), `cors` (`^2.8.5`), `helmet` (`^8.0.0`), `express-rate-limit` (`^7.5.0`), `dotenv`, `uuid`, `zod` (`^4.6.7`) | MIT / BSD | HTTP API routing, security headers, sliding rate limits, runtime schemas |
| **Image Sanitization** | `sharp` (`^0.35.6`) + libvips | Apache-2.0 | Decoding, EXIF metadata removal, resizing, JPEG normalization |
| **Cloud & AI SDKs** | `@google/generative-ai` (`^0.24.0`), `firebase` (`^11.6.1`/`^13.4.0`), `firebase-admin` (`^14.5.1`), `firebase-functions` (`^7.4.0`) | Apache-2.0 | Gemini Developer API integration, Firebase Auth/Firestore/Storage runtime |
| **Build & QA Tooling** | `typescript`, `vite`, `esbuild`, `jest`, `ts-jest`, `supertest`, `@playwright/test`, `@axe-core/playwright`, `@firebase/rules-unit-testing`, `firebase-tools`, `lighthouse`, `ajv`, `@apidevtools/swagger-parser` | Apache-2.0 / MIT | Compilation, bundling, unit/API tests, emulator policy verification, accessibility & schema validation |

---

## 2. Fonts, Brand & Map Attributions

- **Poppins Web Fonts:** Local Latin and Devanagari `.woff2` font files in `public/assets/` and `frontend/web/public/` are distributed under the **SIL Open Font License, Version 1.1** ([public/assets/poppins-OFL.txt](public/assets/poppins-OFL.txt)).
- **Map Data Attribution:** OpenStreetMap tile rendering requires attribution (`© OpenStreetMap contributors`) preserved by Leaflet controls in `PuneSafetyMap.tsx`. Optional Google Maps SDK usage requires retaining Google's on-map legal notices via `google.maps.Map`.
- **Brand & Synthetic Media:** `public/assets/nirbhaya.svg` (three-petal emblem) and `public/assets/pune-walk.webp` are existing project assets; `public/prototype/footpath-sample.png` is a synthetic illustration authored for SafetyBench verification. Confirm asset publishing rights prior to standalone distribution.
- **Workspace Development Skills:** Project-local UI/design skills and their MIT attributions are cataloged in [.agents/README.md](.agents/README.md).
