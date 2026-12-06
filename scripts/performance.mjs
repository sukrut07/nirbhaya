import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';

const configuredOrigin = process.env.PERF_BASE_URL?.trim().replace(/\/+$/, '');
const port = 4175;
const address = configuredOrigin || `http://127.0.0.1:${port}`;
const outputDir = 'artifacts';
mkdirSync(outputDir, { recursive: true });

let server;
let browser;

async function measureApiLatency(origin) {
  const latencies = {};
  for (const endpoint of ['/api/health', '/api/ready', '/api/prototype/state']) {
    const started = performance.now();
    const res = await fetch(origin + endpoint);
    latencies[endpoint] = { status: res.status, latencyMs: Math.round(performance.now() - started) };
  }
  return latencies;
}

try {
  if (!configuredOrigin) {
    if (!existsSync('frontend/web/dist/index.html')) {
      throw new Error('frontend/web/dist/index.html not found. Run npm run build:all before npm run test:performance.');
    }
    server = spawn(process.execPath, ['-e', `require('./dist/app.js').default.listen(${port}, '127.0.0.1', () => console.log('READY'))`], {
      env: { ...process.env, NODE_ENV: 'production', GEMINI_API_KEY: '', PROTOTYPE_FIRESTORE_PROJECT: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      try { ready = (await fetch(address + '/api/ready')).ok; } catch {}
      if (ready) break;
      await sleep(250);
    }
    if (!ready) throw new Error('Backend server did not become ready for React SPA Lighthouse benchmark.');
  }

  const chromePort = 9227;
  browser = await chromium.launch({ args: ['--remote-debugging-port=' + chromePort] });
  const pages = {};
  for (const [key, route] of [['home', '/'], ['demo', '/demo'], ['evaluation', '/evaluation'], ['prototype', '/prototype']]) {
    const run = await lighthouse(address + route, {
      port: chromePort,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices'],
    });
    if (!run?.lhr || run.lhr.runtimeError) throw new Error('Lighthouse failed for ' + route);
    const { audits, categories, lighthouseVersion } = run.lhr;
    const jsBytes = (audits['network-requests']?.details?.items ?? [])
      .filter((item) => item.resourceType === 'Script')
      .reduce((sum, item) => sum + (item.transferSize ?? 0), 0);
    pages[key] = {
      route,
      lighthouseVersion,
      performanceScore: categories.performance.score,
      accessibilityScore: categories.accessibility.score,
      lcpMs: Math.round(audits['largest-contentful-paint'].numericValue),
      cls: audits['cumulative-layout-shift'].numericValue,
      totalBlockingTimeMs: Math.round(audits['total-blocking-time'].numericValue),
      jsTransferBytes: jsBytes,
    };
    writeFileSync(outputDir + '/lighthouse-' + key + '.json', run.report);
  }
  const apiLatency = await measureApiLatency(address);
  writeFileSync(
    outputDir + '/performance-summary.json',
    JSON.stringify({ lab: true, origin: address, profile: 'Lighthouse default mobile', pages, apiLatency }, null, 2) + '\n'
  );
  console.log(JSON.stringify({ pages, apiLatency }, null, 2));
} finally {
  await browser?.close();
  server?.kill();
}
