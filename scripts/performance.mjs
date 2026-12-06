import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';

const port = 4175;
const address = 'http://127.0.0.1:' + port;
const outputDir = 'artifacts';
mkdirSync(outputDir, { recursive: true });
const server = spawn(process.execPath, ['dist/prototype/server.js'], {
  env: { ...process.env, PORT: String(port), NODE_ENV: 'development', GEMINI_API_KEY: '', PROTOTYPE_FIRESTORE_PROJECT: '' },
  stdio: 'inherit',
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error('Prototype server stopped before becoming ready.');
    try { ready = (await fetch(address + '/api/ready')).ok; } catch {}
    if (ready) break;
    await sleep(250);
  }
  if (!ready) throw new Error('Prototype server did not become ready.');
  // Playwright reserves a debugging port and returns a regular browser used by Lighthouse over CDP.
  const chromePort = 9227;
  browser = await chromium.launch({ args: ['--remote-debugging-port=' + chromePort] });
  const pages = {};
  for (const route of ['prototype', 'evaluation']) {
    const run = await lighthouse(address + '/' + route, {
      port: chromePort, output: 'json', logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices'],
    });
    if (!run?.lhr || run.lhr.runtimeError) throw new Error('Lighthouse failed for ' + route);
    const { audits, categories, lighthouseVersion } = run.lhr;
    pages[route] = {
      lighthouseVersion,
      performanceScore: categories.performance.score,
      accessibilityScore: categories.accessibility.score,
      lcpMs: Math.round(audits['largest-contentful-paint'].numericValue),
      cls: audits['cumulative-layout-shift'].numericValue,
      totalBlockingTimeMs: Math.round(audits['total-blocking-time'].numericValue),
    };
    writeFileSync(outputDir + '/lighthouse-' + route + '.json', run.report);
  }
  writeFileSync(outputDir + '/performance-summary.json', JSON.stringify({ lab: true, profile: 'Lighthouse default mobile', pages }, null, 2) + '\n');
  console.log(JSON.stringify(pages, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
