# Nirbhaya feature register

Generated from [FEATURES.json](../FEATURES.json). The original 137-feature specification was unavailable in the checkout.

| ID | Capability | Status | Implementation and limits |
| --- | --- | --- | --- |
| CIVIC-001 | Accessible civic report intake | verified | Uses sample Pune segments and synthetic input. |
| CIVIC-002 | Moderation and community verification | verified | Synthetic actors exercise the review policy. |
| CIVIC-003 | Civic assignment, evidence and independent closure | verified | Corrective evidence is a synthetic text record. No municipal integration. |
| CIVIC-004 | Report expiry and deletion | verified | Expired reports stop affecting route observations. Storage expiry is documented separately. |
| CIVIC-005 | Route preferences and unknown conditions | verified | Uses three illustrative Pune segments. No live routing or safety guarantee. |
| CIVIC-006 | Synthetic institutional analytics | sandbox | Demo timings and counts have no real-world significance. |
| CIVIC-007 | Production municipal resolution and impact measurement | approval required | Requires real institutional participation and consent. |
| AI-001 | Gemini multimodal draft and Sentinel analyzer | blocked configuration | Multimodal adapters, media normalization, timeouts, retries, and manual failovers are verified against mocks. Live inference requires configured GEMINI_API_KEY and PROTOTYPE_GEMINI_MODEL. |
| SENT-001 | Sentinel multimodal incident intake and manual fallback | verified | Local Chromium audio capture is synthetic/mocked in headless CI; hardware mic/camera fidelity depends on user device. |
| SENT-002 | Deterministic verification, epistemic separation, and policy actions | verified | Allowlisted 112/contact actions hand off locally or persist in sandbox; external SMS/police dispatch requires regulatory approval. |
| AI-002 | Marathi, Hindi and English report inputs | verified | Browser test uses Marathi. Live translation adequacy and full UI localization are pending. |
| AI-003 | Legacy text translation and moderation | partial | Legacy only. Live provider output and a human moderation study have not been verified. |
| AI-004 | ElevenLabs voice assistance | planned | The existing endpoint only returns a scripted transcript, labelled simulated. |
| AI-005 | SafetyBench fixtures and evaluation | implemented | Live model run requires credentials. Fixtures are authored and await multilingual human review. |
| GUARD-001 | Trusted-contact alert consent and acknowledgement | sandbox | No real contact information or outbound delivery. |
| GUARD-002 | Journey continuity and offline simulation | sandbox | Uses a simulated clock; browser background execution and automatic device monitoring are outside this path. |
| GUARD-003 | Police, carrier and Aadhaar access | approval required | The prototype does not contact authorities, carriers or identity services. |
| PRIV-001 | Private synthetic note and workspace reset | verified | Sandbox role switching is intentional. This is not a secure real-world vault. |
| PRIV-002 | Firebase direct-client policy hardening | implemented | Legacy API and production IAM remain separate verification surfaces. |
| PRIV-003 | Production user authentication and provider verification | partial | Sandbox identities are synthetic. Email and Google flows were exercised locally with Firebase emulators. Live Google configuration and identity verification are pending. |
| COMM-001 | Community posts, comments, votes and meetups | partial | Public community creation, posts, and event scheduling were exercised locally. Abuse controls and referral workflows need independent verification. |
| COMM-002 | Direct messages and calling | partial | The voice room is simulated. Live calls and the accepted-contact product flow are pending. |
| WEB-001 | Responsive reporting and evidence pages | verified | Measurements cover local Chromium. Native and assistive-technology device testing remain pending. |
| WEB-002 | Prior-work PWA shell and route maps | partial | The isolated sandbox ships a lightweight list instead of a map. No offline report queue or installed-device validation. |
| EVAL-001 | Public evaluation and discoverability | verified | Crawler links need the deployed canonical HTTPS origin. |
| OPS-001 | Multi-service Vercel and Cloud Run packaging | partial | Simulated locally under VERCEL=1 runtime guards; live API health check and environment secrets require verification against https://nirbhaya-ebon.vercel.app. |

See the canonical registry for API routes, source paths and test evidence.
