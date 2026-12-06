# Gemini integration

The sandbox sends optional re-encoded JPEG input, a civic description and a requested locale to the Gemini Developer API. Configure the model by ID with `PROTOTYPE_GEMINI_MODEL`. The response is validated with the same field constraints used by the report workflow. The service records the provider-supplied model version where available. It uses a 12-second HTTP timeout, with manual entry available for missing credentials, invalid image or model output, provider refusal and network failure.

| Capability | Input and output | Evidence |
| --- | --- | --- |
| Civic draft | English, Marathi or Hindi text and optional image. Returns category, summary, observed condition or null, and a list of unknowns. | `src/prototype/gemini.ts`, `tests/prototype.test.ts`, [SafetyBench](AI_EVALUATION.md) |
| Report moderation, publishing and status | Synthetic roles, prior state and evidence note. Server permits only valid transitions. | `src/prototype/workspace.ts` |
| Route rationale | Confirmed observation age, status and selected preference. | `frontend/dashboard/routes.mjs` |
| Emergency and journey | Explicit consent and deterministic simulated actions. | `src/prototype/workspace.ts` |
| Voice | A legacy endpoint returns a fixed simulated transcript. | `src/services/ai.service.ts` |

Gemini has no function-calling or dispatch authority in the prototype. The description and image are untrusted evidence. The prompt asks the model to avoid personal identifiers, unsupported location facts and safety guarantees. The user still reviews every visible field. Translation adequacy, public provider quota and external safety behavior remain evaluation tasks.

[Google structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) · [Image input](https://ai.google.dev/gemini-api/docs/image-understanding)
