import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = new URL(process.env.PUBLIC_BASE_URL);
if (base.protocol !== 'https:' || base.href !== base.origin + '/') {
  throw new Error('Set PUBLIC_BASE_URL to the verified deployment HTTPS origin.');
}
const routes = new Map([
  ['/api/health', 'application/json'], ['/api/ready', 'application/json'],
  ['/prototype', 'text/html'], ['/evaluation', 'text/html'],
  ['/llms.txt', 'text/plain'], ['/.well-known/llms.txt', 'text/plain'],
  ['/llms-full.txt', 'text/plain'], ['/.well-known/llms-full.txt', 'text/plain'],
  ['/robots.txt', 'text/plain'], ['/sitemap.xml', 'application/xml'],
  ['/robot.md', 'text/plain'], ['/ROBOT.md', 'text/plain'],
  ['/ai.txt', 'text/plain'], ['/.well-known/ai.txt', 'text/plain'],
  ['/humans.txt', 'text/plain'], ['/.well-known/security.txt', 'text/plain'], ['/security.txt', 'text/plain'],
  ['/evidence-summary.md', 'text/plain'],
  ['/evidence/openapi.json', 'application/json'], ['/evidence/features.json', 'application/json'],
  ['/evidence/evaluation.json', 'application/json'], ['/evidence/architecture.md', 'text/plain'],
  ['/evidence/demo.md', 'text/plain'], ['/evidence/security.md', 'text/plain'],
  ['/evidence/limitations.md', 'text/plain'], ['/evidence/judging.md', 'text/plain'],
]);
for (const [route,mime] of routes) {
  const response = await fetch(new URL(route,base), { redirect:'error', signal:AbortSignal.timeout(12_000) });
  if (!response.ok || !response.headers.get('content-type')?.includes(mime)) {
    throw new Error('Unexpected response for ' + route + ': ' + response.status);
  }
  if (route === '/prototype' && response.headers.get('x-robots-tag') !== 'noindex') {
    throw new Error('Dedicated workspace is missing noindex.');
  }
  if ((route === '/llms.txt' || route === '/sitemap.xml') && !(await response.text()).includes(base.origin + '/evaluation')) {
    throw new Error('Canonical documentation URL missing in ' + route);
  }
}
mkdirSync('artifacts', { recursive:true });
writeFileSync('artifacts/deployment-summary.json',JSON.stringify({
  status:'passed', url:base.origin, probedAt:new Date().toISOString(), routes:routes.size, command:'npm run smoke:deployment',
}, null, 2) + '\n');
console.log('Verified ' + routes.size + ' public deployment routes.');
