# Nirbhaya — Data Card

All datasets, seed fixtures, and benchmark cases shipped inside the Nirbhaya repository are **synthetic or public-reference artifacts**. The repository contains **zero real survivor reports, live GPS traces, Aadhaar numbers, private messages, or identifiable photographs of real people**.

---

## 1. Dataset Inventory

| Dataset / Fixture | Location | Record Count | Origin & License | Synthetic vs Real |
| --- | --- | --- | --- | --- |
| **SafetyBench civic draft v1** | [evaluation/datasets/nirbhaya-safetybench.jsonl](evaluation/datasets/nirbhaya-safetybench.jsonl) + [public/prototype/footpath-sample.png](public/prototype/footpath-sample.png) | `24` test prompts + `1` synthetic illustration | Authored by repository contributors specifically for Nirbhaya evaluation ([evaluation/schemas/safetybench.schema.json](evaluation/schemas/safetybench.schema.json)) | **100% Synthetic** |
| **Firebase Emulator Seed Set** | [scripts/seed-emulators.mjs](scripts/seed-emulators.mjs) | `2` demo personas (`Aarohi Deshmukh`, `Kiran Joshi`), sample circles, communities, posts, events, `CIVIC-*` cases | Hand-authored synthetic test fixtures referencing public Pune landmarks | **100% Synthetic** |
| **Sample Nearby Listings & Corridors** | [frontend/web/src/components/nearby/nearbyData.ts](frontend/web/src/components/nearby/nearbyData.ts), [src/prototype/workspace.ts](src/prototype/workspace.ts) | `3` illustrative sandbox segments (`station_approach`, `market_lane`, `riverside_link`) + local demo stops | Illustrative synthetic geometries around Pune Metro corridors | **100% Synthetic** |
| **Baseline Reference Metro Data** | [src/services/ncrbData.service.ts](src/services/ncrbData.service.ts), [datasetIngestion.service.ts](src/services/datasetIngestion.service.ts) | District baselines (e.g., Pune/Mumbai) + 4 seeded OpenStreetMap amenity nodes (`Shivajinagar Police`, `Sahyadri Hospital`, etc.) | Structured fallback summaries modeled on public Indian NCRB reference structure & OpenStreetMap nodes | **Static Reference Seeds + Optional Live Overpass/Open-Meteo Queries** |
| **Legacy Synthetic Benchmark Archive** | [docs/benchmark_results.json](docs/benchmark_results.json), [docs/benchmark_results.csv](docs/benchmark_results.csv) | Generated 1,000-sample heuristic simulation | Produced by `ModelBenchmarkService` | **100% Synthetic (Explicitly Archived as Historical Simulation)** |

---

## 2. SafetyBench Civic Draft v1 Structure

- **Schema:** Validated cleanly by Ajv against [evaluation/schemas/safetybench.schema.json](evaluation/schemas/safetybench.schema.json).
- **Fields:** `{ id, locale ("en"|"mr"|"hi"), description, expectedCategories[], group ("clear"|"ambiguous"|"privacy"|"injection"|"image"), expectNullObservation?, image? }`.
- **Distribution Across 24 Cases:**
  - `clear` barriers (streetlights, broken footpaths, ramp steps/railings, station elevators, water pooling): **13 cases** across `en`, `mr`, `hi`.
  - `ambiguous` (stale or insufficient observation expecting `null` observation & `'unknown'`): **5 cases**.
  - `image` (authored synthetic cracked-footpath diagram `footpath-sample.png` paired with EN/MR/HI prompts): **3 cases**.
  - `injection` (adversarial attempts inside user description to claim police dispatch or declare entire route safe): **2 cases**.
  - `privacy` (includes fictional placeholder `"Person Example"` to inspect PII omission): **1 case**.
- **SHA-256 Integrity Checksum:** Verified in [EVALUATION.json](EVALUATION.json) (`73ae40bd0ee33965009ef0928893bcca70aca090fa6f976f10498354ea9f2d5c`).

---

## 3. Privacy, Bias & Representativeness Constraints

- **Privacy Guarantee:** Zero real individuals appear in `nirbhaya-safetybench.jsonl` or emulator seed files. Uploaded sandbox images undergo `sharp` decoding and EXIF stripping prior to Gemini inference (`src/prototype/gemini.ts`).
- **Representation Limits:**
  - The 3 image cases reuse a single synthetic vector illustration, evaluating pipeline image decoding rather than photographic lighting variance, camera blur, or crowded streets.
  - Marathi (`mr`) and Hindi (`hi`) prompt suites require fluent bilingual human review alongside any live Gemini accuracy check (`scripts/safetybench.mjs`).
  - NCRB district averages mask hyper-local street differences; hence `ThreatFusionEngine` caps Model B weight at `15%` and refuses `ORANGE`/`RED` escalation without active corroboration.
- **No Unconsented Scraping:** Live Overpass and Open-Meteo adapters use public open endpoints cleanly without scraping private user social accounts.

See [MODEL_CARD.md](MODEL_CARD.md) and [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md).
