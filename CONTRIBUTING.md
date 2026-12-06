# Contributing to Nirbhaya

Thank you for helping improve Nirbhaya. Read [AGENTS.md](AGENTS.md) in full before opening any branch or modifying code.

---

## 1. Local Development & Verification Setup

- **Node.js `22.19+` (`24.12+` recommended) & npm**
- **Java `21+`** (for Firebase Emulator Suite)

```sh
npm ci
npm --prefix frontend/web ci
npm run build:all
npm run dev
```

Run verification suites before requesting review:
```sh
npm run lint
npm run typecheck
npm run typecheck:web
npm run verify:docs
npm test
npm run test:e2e
npm run test:security
```

---

## 2. Engineering & Safety Rules

1. **Preserve the Sandbox Split:** Keep `/api/prototype/*` (`src/prototype/`, `frontend/dashboard/`) free of production user auth or Firebase dependencies, and maintain strict RBAC/ownership checks on `/api/v1/*` (`src/app.ts`, `src/modules/`).
2. **Contract Synchronization:** After editing Zod schemas or API payloads in `src/prototype/`, regenerate OpenAPI specs with `npm run generate:api`. After updating `FEATURES.json`, regenerate documentation registers with `npm run generate:docs`.
3. **Zero Real Alerts or Private Data:** Tests, seeds, and documentation examples must **never** include real phone numbers, Aadhaar numbers, survivor narratives, API keys, or external dispatch triggers.
4. **Honest Evidence Only:** Update verification claims and [EVALUATION.json](EVALUATION.json) strictly via test runs (`npm run evidence`). Never mark a capability `verified` without inspectable implementation and passing test evidence.
5. **Firebase Security Rules:** Any schema/collection change under `src/modules/` must include matching [firestore.rules](firestore.rules) / [storage.rules](storage.rules) updates verified against [tests/firebase-policy.test.mjs](tests/firebase-policy.test.mjs).

---

## 3. Git & Review Etiquette

- Keep commits clean, single-purpose, and scoped; do not stage ephemeral logs (`firebase-debug.log`, `artifacts/`, `coverage/`) unless part of a verified CI release process.
- Commit with your own configured author name and verified email. Preserve accurate co-author attribution where AI tools assisted.
- Summarize modified files, executed commands, and pass/blocked status clearly in your pull request description (see [TESTING_AND_QA.md](TESTING_AND_QA.md)).
