# Nirbhaya evaluation brief

Nirbhaya connects a commuter’s report of a broken footpath, poor lighting, or an access barrier to a reviewable record of what changed. The prototype is designed for Pune Metro riders, including commuters who need step-free access and people who want to coordinate travel with trusted contacts.

## Try one report from start to finish

1. Open the civic sandbox and load the uneven-footpath sample. Select English, Marathi, or Hindi.
2. Review the fields and submit. Gemini can suggest a structured draft on deployments with a configured provider. Manual entry is available in the same workflow.
3. Switch to the reviewer and approve the submission. Ask a separate neighbour account to confirm it.
4. Switch to the ward officer, assign the case, and record the corrective action.
5. Switch to the independent reviewer and verify closure. Compare the route observation before and after the decision. Use the expiry action to see how old evidence is handled.

The React site serves the sandbox at /demo. The standalone prototype serves it at /prototype. Both use synthetic accounts and records.

## How to check the implementation

- [Evaluation page](/evaluation) shows the feature register and recorded results.
- [Run evidence](https://github.com/Sushrut-Kale/metrodemo/blob/main/EVALUATION.json) identifies the tested source, test counts, provider status, and measured performance.
- [Feature register](https://github.com/Sushrut-Kale/metrodemo/blob/main/FEATURES.json) ties capabilities to the implementation, tests, and limitations.
- [Judging alignment](https://github.com/Sushrut-Kale/metrodemo/blob/main/docs/JUDGING_ALIGNMENT.md) maps the walkthrough and evidence to the published evaluation criteria.

## Scope of the evidence

The sandbox demonstrates an evidence and accountability workflow with synthetic observations. It provides no measurement of real incident reduction or municipal response. Route observations are advisory and can be incomplete. The evaluation distinguishes emulator tests, mocked provider checks, and live provider results. The sandbox does not send real emergency alerts.

The React product workspace demonstrates separate account, community, and location features. Those workflows use the prior-work API, with their own authentication and deployment requirements.
