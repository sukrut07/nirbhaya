import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const from = path => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
const baseCommit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const trackedChanges = execFileSync('git', [
  'status', '--porcelain', '--', '.', ':(exclude)EVALUATION.json', ':(exclude)evaluation/results/gemini-results.json',
], { encoding: 'utf8' }).trim();
const lockfileSha256 = createHash('sha256').update(readFileSync('package-lock.json')).digest('hex');

if (process.argv.includes('--record-source')) {
  if (trackedChanges) throw new Error('Commit the source and test inputs before recording a verification run.');
  mkdirSync('artifacts', { recursive: true });
  writeFileSync('artifacts/run-source.json', JSON.stringify({ baseCommit, lockfileSha256, startedAt: Date.now() }, null, 2) + '\n');
  console.log('Recording evidence for ' + baseCommit);
  process.exit(0);
}

const run = from('artifacts/run-source.json');
const current = !trackedChanges && run?.baseCommit === baseCommit && run.lockfileSha256 === lockfileSha256;
const currentReport = path => current && existsSync(path) && statSync(path).mtimeMs >= run.startedAt ? from(path) : null;
const jest = currentReport('artifacts/jest.json');
const coverage = currentReport('coverage/coverage-summary.json');
const browser = currentReport('artifacts/playwright.json');
const security = currentReport('artifacts/security-summary.json');
const performance = currentReport('artifacts/performance-summary.json');
const rawGemini = from('evaluation/results/gemini-results.json');
const gemini = rawGemini?.status === 'blocked' || rawGemini?.baseCommit === baseCommit ? rawGemini : null;
const deployment = currentReport('artifacts/deployment-summary.json');
const notRun = { status: 'not_run' };
const result = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  baseCommit,
  workingTree: trackedChanges ? 'modified' : 'clean',
  lockfileSha256,
  results: {
    jest: jest ? { status: jest.success ? 'passed' : 'failed', passed: jest.numPassedTests, failed: jest.numFailedTests,
      skipped: jest.numPendingTests + (jest.numTodoTests ?? 0),
      command: coverage ? 'npm run test:coverage' : 'npm test', artifact: 'artifacts/jest.json',
      ...(coverage ? { coverage: coverage.total, coverageArtifact: 'coverage/coverage-summary.json' } : {}) } : notRun,
    browser: browser ? { status: browser.stats.unexpected ? 'failed' : 'passed', passed: browser.stats.expected,
      failed: browser.stats.unexpected, skipped: browser.stats.skipped, flaky: browser.stats.flaky,
      command: 'npm run test:e2e', artifact: 'artifacts/playwright.json' } : notRun,
    firebasePolicies: security ? { ...security, command: 'npm run test:security' } : notRun,
    gemini: gemini ? { status: gemini.status, sampleCount: gemini.sampleCount, reason: gemini.reason,
      dataset: gemini.dataset, datasetSha256: gemini.datasetSha256, metrics: gemini.aggregate ?? null,
      artifact: 'evaluation/results/gemini-results.json' } : notRun,
    performance: performance ? { status: 'measured', ...performance, artifact: 'artifacts/performance-summary.json' } : notRun,
    fieldPerformance: { status: 'not_run', reason: 'No field measurements are available.' },
    deployment: deployment ?? { status: 'blocked', reason: 'No Google Cloud deployment was verified.' },
  },
};
writeFileSync('EVALUATION.json', JSON.stringify(result, null, 2) + '\n');
