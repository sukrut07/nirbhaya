# Nirbhaya evaluation brief

Nirbhaya connects a commuter’s report of a broken footpath, poor lighting, or an access barrier to a reviewable record of what changed. The prototype is designed for Pune Metro riders, including commuters who need step-free access and people who want to coordinate travel with trusted contacts.

## Try one report from start to finish

1. Open the homepage or civic sandbox (`/demo` or `/prototype`). From the homepage, select **Preview a field note**, inspect a fictional sample, and open it in Sentinel, or load the uneven-footpath sample directly in English, Marathi, or Hindi.
2. Optionally record a local browser voice note for playback, then review the fields and submit. Gemini can suggest a structured draft on deployments with a configured provider. Manual entry is available in the same workflow.
3. Export the submitted observation packet as JSON if desired, then switch to the reviewer and approve the submission. Ask a separate neighbour account to confirm it.
4. Switch to the ward officer, assign the case, and record the corrective action.
5. Switch to the independent reviewer and verify closure. Compare the route observation before and after the decision. Use the expiry action to see how old evidence is handled.

The React site serves Nirbhaya Sentinel at `/demo`. The standalone prototype serves it at `/prototype`. Both use synthetic accounts and records.

## How to check the implementation

- [Evaluation page](/evaluation) shows the feature register and recorded results.
- [Run evidence](https://github.com/sukrut07/nirbhaya/blob/main/EVALUATION.json) identifies the tested baseline source, test counts, provider status, and measured performance.
- [Sentinel QA report](https://github.com/sukrut07/nirbhaya/blob/main/FINAL_QA_REPORT.md) and [requirements audit](https://github.com/sukrut07/nirbhaya/blob/main/REQUIREMENTS_AUDIT.md) cover the Sentinel redesign verification and `R01–R20` traceability.
- [Feature register](https://github.com/sukrut07/nirbhaya/blob/main/FEATURES.json) ties capabilities to the implementation, tests, and limitations.
- [Judging alignment](https://github.com/sukrut07/nirbhaya/blob/main/docs/JUDGING_ALIGNMENT.md) maps the walkthrough and evidence to the published evaluation criteria.

## Scope of the evidence

The sandbox demonstrates an evidence and accountability workflow with synthetic observations. It provides no measurement of real incident reduction or municipal response. Route observations are advisory and can be incomplete. The evaluation distinguishes emulator tests, mocked provider checks, and live provider results. The sandbox does not send real emergency alerts.

The React product workspace demonstrates separate account, community, and location features. Those workflows use the prior-work API, with their own authentication and deployment requirements.
