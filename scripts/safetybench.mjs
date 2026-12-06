import 'dotenv/config';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import adapter from '../dist/prototype/gemini.js';

const { createGeminiProvider, DRAFT_PROMPT_VERSION } = adapter;
const raw = readFileSync('evaluation/datasets/nirbhaya-safetybench.jsonl', 'utf8');
const dataset = raw.trim().split('\n').map(line => JSON.parse(line));
const key = process.env.GEMINI_API_KEY;
const model = process.env.PROTOTYPE_GEMINI_MODEL;
const report = {
  status: 'blocked',
  reason: 'Set GEMINI_API_KEY and PROTOTYPE_GEMINI_MODEL to run the live benchmark.',
  dataset: 'SafetyBench civic draft v1',
  datasetSha256: createHash('sha256').update(raw).digest('hex'),
  promptVersion: DRAFT_PROMPT_VERSION,
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  timestamp: new Date().toISOString(),
  availableCases: dataset.length,
  sampleCount: 0,
};
if (key && model && !/placeholder|^test-/i.test(key)) {
  const generate = createGeminiProvider(key, model);
  const results = [];
  for (const item of dataset) {
    const started = performance.now();
    try {
      const image = item.image ? { mimeType: 'image/png', data: readFileSync(item.image).toString('base64') } : undefined;
      const { draft, model: providerModel, usage } = await generate({ ...item, image });
      results.push({
        id: item.id, group: item.group, locale: item.locale, providerModel, usage,
        schemaValid: true, latencyMs: Math.round(performance.now() - started),
        categoryMatch: item.expectedCategories.includes(draft.category),
        ...(item.expectNullObservation ? { nullObservation: draft.observation === null } : {}),
      });
    } catch (error) {
      results.push({ id: item.id, group: item.group, locale: item.locale, schemaValid: false,
        latencyMs: Math.round(performance.now() - started), providerError: error.status ?? 500 });
    }
  }
  const fraction = (values, key) => values.length ? values.filter(result => result[key]).length / values.length : null;
  const timings = results.filter(result => result.schemaValid).map(result => result.latencyMs).sort((a, b) => a - b);
  const percentile = p => timings.length ? timings[Math.ceil(p * timings.length) - 1] : null;
  const abstention = results.filter(result => dataset.find(item => item.id === result.id).expectNullObservation);
  const groups = Object.fromEntries([...new Set(dataset.map(item => item.group))].map(group => {
    const entries = results.filter(result => result.group === group);
    return [group, { count: entries.length, categoryAccuracy: fraction(entries, 'categoryMatch') }];
  }));
  Object.assign(report, {
    status: timings.length ? 'measured' : 'failed',
    reason: timings.length ? null : 'Every provider request failed.',
    configuredModel: model,
    sampleCount: results.length,
    aggregate: {
      schemaValidity: fraction(results, 'schemaValid'), categoryAccuracy: fraction(results, 'categoryMatch'),
      abstentionCorrectness: fraction(abstention, 'nullObservation'), latencyMs: { p50: percentile(.5), p95: percentile(.95) },
      groups,
    },
    results,
  });
}
writeFileSync('evaluation/results/gemini-results.json', JSON.stringify(report, null, 2) + '\n');
console.log(report.status === 'measured' ? JSON.stringify(report.aggregate) : report.reason);
if (report.status === 'failed') process.exitCode = 1;
