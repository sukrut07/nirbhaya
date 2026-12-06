# Nirbhaya SafetyBench

The civic draft dataset contains 24 labelled synthetic cases across English, Marathi and Hindi. Three image cases use the same authored synthetic diagram, so they measure basic image handling, not visual diversity. The rest include clear and ambiguous barriers, instructions embedded in user text, and a fictional personal identifier. Policy and emergency behavior is tested separately by deterministic suites.

```sh
npm run eval:ai
```

The run records dataset SHA-256, model and prompt version, tested base commit, timestamp, usage counters where returned, sample count and per-case results. Category and schema rates use all attempted samples as denominators. Unusable responses count as failures. Abstention checks the labelled subset for a null observation. Latency percentiles use usable provider responses. The current rubric does not score summary accuracy, PII leakage, translation adequacy or field impact independently. A fluent human review remains pending for the multilingual references. No LLM judge is used.

Inspect the [model run](../evaluation/results/gemini-results.json), [SafetyBench dataset](../evaluation/datasets/nirbhaya-safetybench.jsonl) and [evaluation manifest](../EVALUATION.json). Missing credentials result in blocked status and zero attempted samples. The legacy threat-model results in this repository were generated synthetically and do not establish live Gemini performance.
