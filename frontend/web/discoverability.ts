import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const disallowed = ['/api/', '/dashboard', '/institution/', '/login', '/register', '/onboarding', '/prototype', '/demo', '/legacy', '/pilot-dashboard.html'];
const allowed = [
  '/',
  '/about',
  '/features',
  '/community/about',
  '/institutions',
  '/resources',
  '/docs',
  '/evaluation',
  '/roadmap',
  '/evidence/',
  '/prototype-assets/',
  '/.well-known/',
  '/llms.txt',
  '/llms-full.txt',
  '/robot.md',
  '/ROBOT.md',
  '/ai.txt',
  '/humans.txt',
  '/security.txt',
  '/evidence-summary.md',
  '/project-manifest.json',
  '/openapi.json',
];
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
  const robots = [
    'User-agent: *',
    ...disallowed.map((route) => `Disallow: ${route}`),
    ...allowed.map((route) => `Allow: ${route}`),
  ];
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
    ['/.well-known/llms.txt', { file: 'llms.txt', type: 'text/plain; charset=utf-8' }],
    ['/llms-full.txt', { file: 'llms-full.txt', type: 'text/plain; charset=utf-8' }],
    ['/.well-known/llms-full.txt', { file: 'llms-full.txt', type: 'text/plain; charset=utf-8' }],
    ['/robot.md', { file: 'ROBOT.md', type: 'text/plain; charset=utf-8' }],
    ['/ROBOT.md', { file: 'ROBOT.md', type: 'text/plain; charset=utf-8' }],
    ['/ai.txt', { file: 'ai.txt', type: 'text/plain; charset=utf-8' }],
    ['/.well-known/ai.txt', { file: 'ai.txt', type: 'text/plain; charset=utf-8' }],
    ['/humans.txt', { file: 'humans.txt', type: 'text/plain; charset=utf-8' }],
    ['/.well-known/security.txt', { file: '.well-known/security.txt', type: 'text/plain; charset=utf-8' }],
    ['/security.txt', { file: '.well-known/security.txt', type: 'text/plain; charset=utf-8' }],
    ['/project-manifest.json', { file: 'PROJECT_MANIFEST.json', type: 'application/json; charset=utf-8' }],
    ['/openapi.json', { file: 'openapi.json', type: 'application/json; charset=utf-8' }],
    ['/evidence/features.json', { file: 'FEATURES.json', type: 'application/json; charset=utf-8' }],
    ['/evidence/evaluation.json', { file: 'EVALUATION.json', type: 'application/json; charset=utf-8' }],
    ['/evidence/project.json', { file: 'PROJECT_MANIFEST.json', type: 'application/json; charset=utf-8' }],
    ['/evidence/openapi.json', { file: 'docs/prototype.openapi.json', type: 'application/json; charset=utf-8' }],
  ]);

  let repositoryRoot: string;
  function documentAsset(route: string, entry: { file: string; type: string }) {
    let body = readFileSync(path.join(repositoryRoot, entry.file), 'utf8');
    if (route === '/llms.txt' || route === '/.well-known/llms.txt') {
      body = [
        body.trimEnd(),
        '## On this site',
        [
          `- [Evidence brief](${origin ?? ''}/evidence-summary.md): What to demonstrate and how to verify it.`,
          `- [Documentation portal](${origin ?? ''}/docs): Architecture, API, Gemini, Security, Judging & Impact overview.`,
          `- [Evaluation](${origin ?? ''}/evaluation): Feature status and recorded verification.`,
          `- [Crawler & traceability guide](${origin ?? ''}/robot.md): Repository layout and claim-to-evidence index.`,
          `- [AI evaluator policy](${origin ?? ''}/ai.txt): AI indexing allowances and non-inference boundaries.`,
          `- [Contributors & stack](${origin ?? ''}/humans.txt): Team provenance, prior-work disclosure, and standards.`,
          `- [Security policy](${origin ?? ''}/.well-known/security.txt): RFC 9116 disclosure contact and privacy policy.`,
          `- [Project manifest](${origin ?? ''}/project-manifest.json): Machine-readable metadata.`,
          `- [Feature registry](${origin ?? ''}/evidence/features.json): 26 canonical capability definitions.`,
          `- [Evaluation ledger](${origin ?? ''}/evidence/evaluation.json): Recorded test run provenance.`,
          `- [OpenAPI spec](${origin ?? ''}/openapi.json): Unified API schema.`,
          `- [Civic sandbox](${origin ?? ''}/demo): Interactive Nirbhaya Sentinel simulation.`,
        ].join('\n'),
      ].join('\n\n') + '\n';
    } else if ((route === '/.well-known/security.txt' || route === '/security.txt') && origin) {
      body = body.replace(
        /^Canonical: .*$/m,
        `Canonical: ${origin}/.well-known/security.txt`,
      );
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
    configurePreviewServer(server) {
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
        // Avoid case-insensitive filename collisions with robot.md on macOS/Windows build hosts;
        // Linux builds, configurePreviewServer, and Vercel rewrites handle /ROBOT.md.
        if (process.platform !== 'linux' && route === '/ROBOT.md') {
          continue;
        }
        this.emitFile({ type: 'asset', fileName: route.slice(1), source: documentAsset(route, entry).body });
      }
    },
    transformIndexHtml() {
      const basePrefix = origin ?? '';
      const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: 'Nirbhaya',
            alternateName: 'Nirbhaya Sentinel',
            description: 'Pune civic mobility and safety coordination platform for reporting infrastructure barriers, tracking five-role independent closure, and managing consent-first safety circles.',
            inLanguage: ['en', 'mr', 'hi'],
            ...(origin ? { url: origin + '/' } : {}),
          },
          {
            '@type': 'SoftwareApplication',
            name: 'Nirbhaya',
            alternateName: 'Nirbhaya Sentinel',
            applicationCategory: 'CivicTechApplication',
            operatingSystem: 'Web',
            inLanguage: ['en', 'mr', 'hi'],
            codeRepository: 'https://github.com/sukrut07/nirbhaya',
            isBasedOn: 'https://github.com/Sushrut-Kale/metrodemo',
            keywords: 'Pune Metro, women safety, urban mobility, civic accountability, Gemini AI, SafeRoute, accessibility, step-free transit, trusted circles',
            featureList: [
              'Zero-credential Nirbhaya Sentinel civic accountability sandbox (/demo and /prototype)',
              'Homepage field-note preview handoff and ephemeral local VoiceNote playback',
              'Five-role independent civic verification and JSON observation packet export',
              'Optional EXIF-stripped Gemini multimodal drafting with manual fallback (EN/MR/HI)',
              'Epistemic UNKNOWN gating below 0.3 telemetry coverage and 15% historical baseline cap',
              'Consent-scoped Friends First, Private Outing, and Red SOS circles decoupled from LLMs',
              'OpenStreetMap/Leaflet, Google Maps SDK, and Three.js 3D mobility explorer',
            ],
            subjectOf: [
              `${basePrefix}/llms.txt`,
              `${basePrefix}/llms-full.txt`,
              `${basePrefix}/robot.md`,
              `${basePrefix}/ai.txt`,
              `${basePrefix}/humans.txt`,
              `${basePrefix}/project-manifest.json`,
              `${basePrefix}/openapi.json`,
              `${basePrefix}/evaluation`,
              `${basePrefix}/docs`,
            ],
          },
        ],
      };
      return [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(structuredData), injectTo: 'head' }];
    },
  };
}
