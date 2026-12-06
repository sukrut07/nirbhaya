# Testing and evidence

Run tests from the root after a lockfile install and build. `npm test` covers Jest unit and API suites. The legacy suite uses Firebase mocks. `npm run test:security` tests actual Firestore and Storage Security Rules with Firebase Emulator Suite and a synthetic project ID. Java 21+ must be available on PATH. The policy suite uses ports 8180 and 9299 so that it can run alongside local development. Sandbox access tests also verify the application policies that run above the datastore.

Use Chromium installed by Playwright. `npm run test:e2e` exercises the normal HTTP server and browser entry points. It covers civic flow, synthetic journey roles, keyboard and axe checks, offline feedback, and seven widths. It writes JSON and screenshots to `artifacts/`. `npm run test:performance` runs Lighthouse in local Chromium. These are lab results.

Start the React site and seeded emulators with `npm run dev`. In a separate terminal, run `npm run test:web` to check the React site on desktop and mobile. It covers the landing carousels, emulator sign-in, community creation, event scheduling, synthetic alert acknowledgement, and independent civic closure. Screenshots are written to `artifacts/web-screenshots/`. Run `NIRBHAYA_TEST_GOOGLE_EMULATOR=1 npm run test:web` to include the Firebase Auth Emulator's Google popup and verify that the new account can create its profile. The popup loads its UI assets over HTTPS.

The React browser checks inspect the phone dialer and SMS draft links without invoking them. They verify that changing recipients makes no alert request, that location starts after a user action, and that a synthetic position update refreshes the radar and nearby listing. They also cover the simulator’s phone-action isolation, saved language changes, and the public community entry point.

To regenerate machine-readable evidence from new runs:

```sh
npm run evidence -- --record-source
npm run test:coverage -- --collectCoverageFrom='src/**/*.ts' --coverageReporters=json-summary --coverageReporters=text-summary --json --outputFile=artifacts/jest.json
npm run test:e2e
npm run test:security
npm run test:performance
npm run eval:ai
npm run evidence
```

The CI workflow collects report output, deployable contract checks and screenshots. The separate SafetyBench job opts in to real provider use. Run from a clean source commit for meaningful evidence provenance. The local file records the tested base commit, lockfile hash and working tree status. Aggregate evidence excludes stale reports and treats the two published results files as outputs.
