# Sentinel requirement traceability

Results cover the local React application, isolated sandbox and emulator-backed product. Provider contract tests use controlled responses. The local service reported Gemini unavailable.

| ID | Requirement | Implementation and relevant surface | Endpoint | Acceptance check and actual result | Remaining work | Status |
|---|---|---|---|---|---|---|
| R01 | Genuine unstructured input | SandboxReportForm accepts arbitrary commuter descriptions | /api/prototype/reports | Submitted a custom observation and read it back from the downloaded record | — | Verified working |
| R02 | Text, audio and images | Report form, camera input, VoiceNote | /api/prototype/draft | Text submitted, synthetic audio recorded and discarded, image adapter contract passed | Gemini audio interpretation and physical device capture | Partially implemented |
| R03 | Actual Gemini pipeline | Server Gemini provider with model selection and timeout | /api/prototype/draft | Provider adapter test passed, local service had no configured provider | Exercise a live configured model | Blocked |
| R04 | Validated structured incident | Existing Zod civic draft schema validates category, observation, summary and unknowns | /api/prototype/draft | Malformed provider output rejected | Extend beyond civic incidents | Partially implemented |
| R05 | Distinguish evidence, claims and unknowns | Editable observation and unknowns, illustrative field notes | /api/prototype/draft | Preview and review fields exercised | Separate attributed allegations for harassment inputs | Partially implemented |
| R06 | Verification from actual checks | SandboxReports displays server-driven moderation and independent closure | /api/prototype/reports/{id}/action | Role-dependent review, confirmation and closure passed | Cross-source conflict and duplicate-media checks | Partially implemented |
| R07 | Meaningful actions | Report submission, review, deletion and JSON export | /api/prototype/reports | Submitted, exported and deleted a synthetic record | Broader intent-specific assistance | Partially implemented |
| R08 | Isolated end-to-end action | Field note passes from homepage to editable sandbox report | /api/prototype/reports | Full-stack browser test observed submission and deletion | — | Verified working |
| R09 | Emergency access without AI | SafetyDock and manual dialer links | Browser tel links | Browser verified dialer destinations with Gemini unavailable | — | Verified working |
| R10 | Demonstrate societal benefit | Civic report travels from commuter to independent closure | /api/prototype/reports/{id}/action | Tested case transition sequence | Measure real-world outcomes in a pilot | Verified working |
| R11 | Natural communication to complex systems | Gemini drafting and manual report-to-queue path | /api/prototype/draft | Adapter and manual path passed separately | Live provider end-to-end test | Partially implemented |
| R12 | Explain proposed actions | Field-note preview explains pending review and missing evidence | Client preview | Selected access barrier and opened its editable note | Incident-specific rationales for all actions | Partially implemented |
| R13 | Consent and privacy | Role-filtered sandbox, opt-in journey controls, ephemeral local audio | /api/prototype/journey | Session separation, private notes, consent and acknowledgement passed | — | Verified working |
| R14 | Arbitrary judge inputs | Open synthetic workspace and editable report | /api/prototype/state | Unauthenticated custom report and download passed | Arbitrary live multimodal interpretation | Partially implemented |
| R15 | Responsive, accessible interface | LandingHero, public navigation, Sentinel three-region workspace | React routes | Five-width layout checks and automated WCAG checks passed | Physical-device and assistive-technology review | Partially implemented |
| R16 | Provider failure fallback | Unavailable-provider notice and manual submission | /api/prototype/state | Submitted successfully with Gemini unavailable | Live timeout and provider quota exercise | Partially implemented |
| R17 | Essential navigation and controls | Homepage CTAs, language switch, report queue, map, safety dock | Multiple | Full-stack browser suite passed | Exhaustive hardware/provider combinations | Partially implemented |
| R18 | Distinguish demo data | Field note modal and sandbox carry fictional/synthetic labels | /api/prototype/state | Browser opened the labelled preview and independent sandbox | — | Verified working |
| R19 | Hosted access | Local deployment targets exist | Deployment dependent | Local Vite and Express connectivity passed | Authorized public origin and hosted verification | Blocked |
| R20 | Evidence-backed claims | Browser, unit, integration and docs checks | Multiple | Results recorded in FINAL_QA_REPORT.md | Live-provider and hosted evidence pending | Partially implemented |
