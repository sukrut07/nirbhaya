# Model card

The supported model is the Gemini Developer API model configured for the deployment. It drafts editable civic observations from English, Marathi and Hindi descriptions and optional image input. The response schema covers an issue category, summary, observed condition and uncertainty. The provider response and local validation determine whether a draft is usable.

Use it with synthetic or permission-cleared infrastructure evidence. Treat unsupported location or injury claims as unknown. The model cannot set access permissions, publish a report, claim a dispatch confirmation, or trigger an emergency action. Gemini availability and output quality depend on the configured model, the language and evidence. See [SafetyBench](AI_EVALUATION.md) for measured status and dataset limits.
