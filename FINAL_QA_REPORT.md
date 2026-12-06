# Sentinel redesign QA

The homepage, Sentinel workspace and product API ran locally on ports 5173 and 8082 with Firebase emulators and isolated in-memory civic workspaces.

| Check | Result |
|---|---|
| Root lint, backend and web type checks | Passed |
| Unit/API tests | 65 passed across 5 suites |
| Scoped integration tests | 21 passed across 2 suites, overlapping the unit/API run |
| Full-stack Playwright | Passed, including field-note handoff, submission, synthetic audio capture, denial fallback, deletion, moderation, consent, emergency links and locale switching |
| Automated axe checks | Passed on home, login, register and demo |
| Responsive layout | Home and Sentinel checked at 360, 390, 768, 1024 and 1440 pixels |
| Observation export | Downloaded JSON matched the submitted text and review status |
| Production build | Passed. Vite reported large vendor chunks including Three.js and Recharts |
| Generated API contracts and documentation | Regenerated and validated |

The browser suite reported zero unexpected page or console errors. Earlier runs exposed outdated hero selectors and a second report left behind by the new browser scenario. The updated test verifies and deletes its own observation before the moderation scenario.

Gemini text and image adapter tests used controlled provider responses. The local service lacked a live provider configuration. Local browser audio playback was exercised with a generated audio track. Physical microphones, camera hardware and Gemini audio analysis were unverified. The voice note remains local, and its details must be entered into the report manually. Emergency tests inspected dialer targets and simulated consent transitions. No real alerts were sent. Public deployment is pending.
