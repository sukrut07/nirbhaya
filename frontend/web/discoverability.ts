import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const disallowed = ['/api/', '/dashboard', '/institution/', '/login', '/register', '/onboarding', '/demo', '/prototype', '/legacy'];
const publicRoutes = [
  '/',
  '/about',
  '/features',
  '/community/about',
  '/institutions',
  '/resources',
  '/docs',
  '/docs/architecture',
  '/docs/features',
  '/docs/api',
  '/docs/gemini',
  '/docs/security',
  '/docs/testing',
  '/docs/limitations',
  '/evaluation',
  '/roadmap',
  '/evidence-summary.md',
];

function siteOrigin(raw: string | undefined) {
  if (!raw?.trim()) return undefined;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error('VITE_PUBLIC_SITE_URL must be a canonical HTTPS origin.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_PUBLIC_SITE_URL must be a canonical HTTPS origin without a path, query, or fragment.');
  }
  return url.origin;
}

export function discoverability(rawOrigin?: string): Plugin {
  const origin = siteOrigin(rawOrigin);
  const robots = ['User-agent: *', ...disallowed.map((route) => `Disallow: ${route}`), 'Allow: /prototype-assets/'];
  if (origin) robots.push(`Sitemap: ${origin}/sitemap.xml`);

  const assets = new Map<string, { type: string; body: string }>([
    ['/robots.txt', { type: 'text/plain; charset=utf-8', body: robots.join('\n') + '\n' }],
  ]);
  if (origin) {
    const urls = publicRoutes.map((route) => `  <url><loc>${origin}${route}</loc></url>`).join('\n');
    assets.set('/sitemap.xml', {
      type: 'application/xml; charset=utf-8',
      body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    });
  }

  const rootDocuments = new Map<string, { file: string; type: string }>([
    ['/llms.txt', { file: 'llms.txt', type: 'text/plain; charset=utf-8' }],
    ['/llms-full.txt', { file: 'llms-full.txt', type: 'text/plain; charset=utf-8' }],
    ['/robot.md', { file: 'ROBOT.md', type: 'text/plain; charset=utf-8' }],
    ['/project-manifest.json', { file: 'PROJECT_MANIFEST.json', type: 'application/json; charset=utf-8' }],
    ['/openapi.json', { file: 'openapi.json', type: 'application/json; charset=utf-8' }],
  ]);
  let repositoryRoot: string;
  function documentAsset(route: string, entry: { file: string; type: string }) {
    let body = readFileSync(path.join(repositoryRoot, entry.file), 'utf8');
    if (route === '/llms.txt') {
      body = [
        body.trimEnd(),
        '## On this site',
        [
          `- [Evidence brief](${origin ?? ''}/evidence-summary.md): What to demonstrate and how to verify it.`,
          `- [Documentation portal](${origin ?? ''}/docs): Architecture, API, Gemini, Security, Judging & Impact overview.`,
          `- [Evaluation](${origin ?? ''}/evaluation): Feature status and recorded verification.`,
          `- [Project manifest](${origin ?? ''}/project-manifest.json): Machine-readable metadata.`,
          `- [OpenAPI spec](${origin ?? ''}/openapi.json): Unified API schema.`,
          `- [Civic sandbox](${origin ?? ''}/demo): Interactive simulation.`,
        ].join('\n'),
      ].join('\n\n') + '\n';
    }
    return { type: entry.type, body };
  }
  return {
    name: 'nirbhaya-discoverability',
    configResolved(config) {
      repositoryRoot = path.resolve(config.root, '..', '..');
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        const requestPath = req.url?.split('?')[0] ?? '';
        const entry = rootDocuments.get(requestPath);
        const asset = entry ? documentAsset(requestPath, entry) : assets.get(requestPath);
        if (!asset) return next();
        res.setHeader('Content-Type', asset.type);
        res.end(asset.body);
      });
    },
    generateBundle() {
      for (const [route, { body }] of assets) {
        this.emitFile({ type: 'asset', fileName: route.slice(1), source: body });
      }
      for (const [route, entry] of rootDocuments) {
        this.emitFile({ type: 'asset', fileName: route.slice(1), source: documentAsset(route, entry).body });
      }
    },
    transformIndexHtml() {
      const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Nirbhaya',
        description: 'Pune civic mobility prototype for reporting infrastructure barriers and following them through verified closure.',
        inLanguage: ['en', 'mr', 'hi'],
        ...(origin ? { url: origin + '/' } : {}),
      };
      return [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(structuredData), injectTo: 'head' }];
    },
  };
}
