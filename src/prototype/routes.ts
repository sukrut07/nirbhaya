import express, { NextFunction, Request, Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import rateLimit from 'express-rate-limit';
import { z, ZodError } from 'zod';
import { createGeminiProvider, DraftProvider, draftRequestSchema } from './gemini';
import { createSentinelGeminiProvider, normalizeGeminiModelName, SentinelAnalyzeProvider } from './sentinel-gemini';
import { retrievePublicContext } from './sentinel-context';
import { executeIncidentAction } from './sentinel-policy';
import { incidentActionExecuteSchema, sentinelAnalyzeRequestSchema } from './sentinel-schemas';
import { buildSentinelIncident, runLiveGeminiSmoke } from './sentinel-service';
import { FirestoreWorkspaceStore, MemoryWorkspaceStore, WorkspaceStore } from './store';
import {
  actors, actorSchema, changeJourney, changeReport, deleteReport, draftSchema, journeyActionSchema,
  journeyStartSchema, privateNoteSchema, PrototypeError, reportActionSchema, startJourney, submissionSchema,
  submitReport, Workspace, workspaceView,
} from './workspace';

const ROOT =
  existsSync(path.join(process.cwd(), 'FEATURES.json')) && existsSync(path.join(process.cwd(), 'public'))
    ? process.cwd()
    : path.resolve(__dirname, '..', '..');
const PUBLIC = path.join(ROOT, 'public');
const DISCOVERY = path.join(ROOT, 'frontend', 'web', 'public');
const COOKIE = 'nirbhaya_sandbox';
const idSchema = z.string().uuid();
const allowedFiles = new Map<string, string>([
  ['features.json', 'FEATURES.json'],
  ['evaluation.json', 'EVALUATION.json'],
  ['project.json', 'PROJECT_MANIFEST.json'],
  ['openapi.json', 'docs/prototype.openapi.json'],
  ['architecture.md', 'docs/ARCHITECTURE.md'],
  ['demo.md', 'docs/DEMO.md'],
  ['demo-guide.md', 'DEMO_GUIDE.md'],
  ['api-docs.md', 'API_DOCUMENTATION.md'],
  ['sentinel-qa.md', 'FINAL_QA_REPORT.md'],
  ['requirements-audit.md', 'REQUIREMENTS_AUDIT.md'],
  ['judging.md', 'docs/JUDGING_ALIGNMENT.md'],
  ['evaluation.md', 'docs/AI_EVALUATION.md'],
  ['limitations.md', 'docs/LIMITATIONS.md'],
  ['security.md', 'SECURITY.md'],
  ['safetybench.jsonl', 'evaluation/datasets/nirbhaya-safetybench.jsonl'],
  ['gemini-results.json', 'evaluation/results/gemini-results.json'],
]);

interface RouterOptions {
  store?: WorkspaceStore;
  provider?: DraftProvider | null;
  sentinelProvider?: SentinelAnalyzeProvider | null;
  now?: () => number;
  secureCookie?: boolean;
  publicBaseUrl?: string;
  mountDashboardRoute?: boolean;
}

function publicOrigin(raw?: string, strict = true): string | undefined {
  const cleaned = raw?.trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return undefined;
  try {
    const value = new URL(cleaned);
    if (value.protocol !== 'https:' || value.username || value.password || value.pathname !== '/' || value.search || value.hash) {
      throw new Error('PUBLIC_BASE_URL must be an HTTPS origin without a path.');
    }
    return value.origin;
  } catch (err) {
    if (strict) throw err;
    console.warn('Ignoring invalid PUBLIC_BASE_URL environment value.');
    return undefined;
  }
}

function workspaceId(req: Request) {
  const cookie = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${COOKIE}=`));
  const parsed = idSchema.safeParse(cookie?.slice(COOKIE.length + 1));
  return parsed.success ? parsed.data : undefined;
}

function asyncRoute(run: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { run(req, res).catch(next); };
}

export function createPrototypeRouter(options: RouterOptions = {}) {
  const router = express.Router();
  const now = options.now ?? Date.now;
  const base = options.publicBaseUrl !== undefined
    ? publicOrigin(options.publicBaseUrl, true)
    : publicOrigin(process.env.PUBLIC_BASE_URL, false);
  const secure = options.secureCookie ?? process.env.NODE_ENV === 'production';
  const project = process.env.PROTOTYPE_FIRESTORE_PROJECT?.trim();
  const store = options.store ?? (project ? new FirestoreWorkspaceStore(project) : new MemoryWorkspaceStore());
  const key = process.env.GEMINI_API_KEY?.trim();
  const validKey = key && !/placeholder|^test-/i.test(key) ? key : undefined;
  const model = normalizeGeminiModelName(process.env.PROTOTYPE_GEMINI_MODEL);
  const provider = options.provider !== undefined ? options.provider
    : validKey && model ? createGeminiProvider(validKey, model) : null;
  const sentinelProvider = options.sentinelProvider !== undefined ? options.sentinelProvider
    : validKey && model ? createSentinelGeminiProvider(validKey, model) : null;

  function sendPage(res: Response, file: string) {
    res.sendFile(path.join(PUBLIC, 'prototype', file));
  }

  const stateResponse = (res: Response, workspace: Workspace, at: number) =>
    res.json({
      ...workspaceView(workspace, at),
      actors,
      aiAvailable: Boolean(provider || sentinelProvider),
      sentinelAiAvailable: Boolean(sentinelProvider),
      geminiModelConfigured: model,
      storage: store.mode,
    });

  const dashboardRoutes = options.mountDashboardRoute === false ? ['/prototype'] : ['/dashboard', '/prototype'];
  router.get(dashboardRoutes, (_req, res) => {
    res.set('X-Robots-Tag', 'noindex');
    sendPage(res, 'index.html');
  });
  router.get('/evaluation', (_req, res) => {
    res.links({ describedby: '/llms.txt', alternate: '/evidence-summary.md' });
    sendPage(res, 'evaluation.html');
  });
  router.get('/prototype-assets/:file', (req, res, next) => {
    const name = req.params.file;
    const branding: Record<string, string> = { 'emblem.svg': 'nirbhaya.svg', 'icons.svg': 'icons.svg', 'pune-walk.webp': 'pune-walk.webp' };
    if (Object.hasOwn(branding, name)) return res.sendFile(path.join(PUBLIC, 'assets', branding[name]));
    if (/^poppins-(latin|devanagari)-(400|500|600)\.woff2$/.test(name)) {
      return res.sendFile(path.join(PUBLIC, 'assets', name));
    }
    if (['workspace.js', 'evaluation.js', 'prototype.css', 'footpath-sample.png'].includes(name)) return sendPage(res, name);
    return next();
  });

  router.get('/evidence/:file', (req, res, next) => {
    const target = allowedFiles.get(req.params.file);
    if (!target || !existsSync(path.join(ROOT, target))) return next();
    if (target.endsWith('.md') || target.endsWith('.jsonl')) res.type('text/plain');
    return res.sendFile(path.join(ROOT, target));
  });

  router.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  router.get('/api/ready', asyncRoute(async (_req, res) => {
    let timeout: NodeJS.Timeout | undefined;
    try {
      await Promise.race([store.ready(), new Promise((_, reject) => { timeout = setTimeout(reject, 2000); })]);
      return res.json({ status: 'ready' });
    } catch {
      return res.status(503).json({ status: 'unavailable' });
    } finally {
      clearTimeout(timeout);
    }
  }));

  const links = [
    ['Evaluation brief', '/evidence-summary.md', 'A reproducible civic workflow and its limits.'],
    ['Evaluation', '/evaluation', 'Feature register and recorded verification.'],
    ['Crawler guide', '/robot.md', 'Repository layout and claim-to-evidence directory.'],
    ['AI policy', '/ai.txt', 'AI evaluator allowances and non-inference boundaries.'],
    ['Contributors & stack', '/humans.txt', 'Team provenance, prior-work disclosure, and standards.'],
    ['Security policy', '/.well-known/security.txt', 'RFC 9116 security contact and policy.'],
    ['Demo', '/evidence/demo.md', 'Sample inputs, sandbox roles, and the expected result.'],
    ['Sentinel QA report', '/evidence/sentinel-qa.md', 'Latest local Sentinel browser, unit, export, and a11y checks.'],
    ['Requirements audit', '/evidence/requirements-audit.md', 'R01–R20 requirement traceability and remaining work.'],
    ['Judging alignment', '/evidence/judging.md', 'Evidence mapped to the published event rubric.'],
    ['Architecture', '/evidence/architecture.md', 'Components, policies, and data flow.'],
    ['OpenAPI', '/evidence/openapi.json', 'Sandbox API contract.'],
    ['Feature registry', '/evidence/features.json', 'Implementation, tests, and limitations.'],
    ['Recorded results', '/evidence/evaluation.json', 'Run provenance and provider status.'],
    ['Full text documentation', '/llms-full.txt', 'Selected project docs and the evaluation brief.'],
  ];

  const sendLlmsTxt = (_req: Request, res: Response) => {
    const index = links.map(([name, url, summary]) => `- [${name}](${base ?? ''}${url}): ${summary}`).join('\n');
    const rootIndex = readFileSync(path.join(ROOT, 'llms.txt'), 'utf8').trimEnd();
    res.type('text/plain').send(`${rootIndex}\n\n## On this site\n\n${index}\n`);
  };
  const sendSecurityTxt = (_req: Request, res: Response) => {
    const raw = readFileSync(path.join(ROOT, '.well-known', 'security.txt'), 'utf8');
    const body = base ? raw.replace(/^Canonical: .*$/m, `Canonical: ${base}/.well-known/security.txt`) : raw;
    res.type('text/plain').send(body);
  };

  router.get(['/llms.txt', '/.well-known/llms.txt'], sendLlmsTxt);
  router.get(['/llms-full.txt', '/.well-known/llms-full.txt'], (_req, res) => res.type('text/plain').sendFile(path.join(ROOT, 'llms-full.txt')));
  router.get(['/robot.md', '/ROBOT.md'], (_req, res) => res.type('text/plain').sendFile(path.join(ROOT, 'ROBOT.md')));
  router.get(['/ai.txt', '/.well-known/ai.txt'], (_req, res) => res.type('text/plain').sendFile(path.join(ROOT, 'ai.txt')));
  router.get('/humans.txt', (_req, res) => res.type('text/plain').sendFile(path.join(ROOT, 'humans.txt')));
  router.get(['/.well-known/security.txt', '/security.txt'], sendSecurityTxt);
  router.get('/project-manifest.json', (_req, res) => res.type('application/json').sendFile(path.join(ROOT, 'PROJECT_MANIFEST.json')));
  router.get('/openapi.json', (_req, res) => res.type('application/json').sendFile(path.join(ROOT, 'openapi.json')));
  router.get('/evidence-summary.md', (_req, res) => res.type('text/plain').sendFile(path.join(DISCOVERY, 'evidence-summary.md')));
  router.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send([
      'User-agent: *',
      'Disallow: /api/',
      'Disallow: /prototype',
      'Disallow: /dashboard',
      'Disallow: /institution/',
      'Disallow: /legacy',
      'Disallow: /pilot-dashboard.html',
      'Allow: /prototype-assets/',
      'Allow: /.well-known/',
      'Allow: /llms.txt',
      'Allow: /llms-full.txt',
      'Allow: /robot.md',
      'Allow: /ROBOT.md',
      'Allow: /ai.txt',
      'Allow: /humans.txt',
      'Allow: /security.txt',
      'Allow: /evidence-summary.md',
      'Allow: /project-manifest.json',
      'Allow: /openapi.json',
      ...(base ? [`Sitemap: ${base}/sitemap.xml`] : []),
    ].join('\n') + '\n');
  });
  router.get('/sitemap.xml', (_req, res) => {
    if (!base) return res.status(404).type('text/plain').send('The canonical HTTPS origin is not configured.\n');
    const urls = ['/evaluation', '/evidence-summary.md', '/evidence/architecture.md', '/evidence/demo.md',
      '/evidence/judging.md', '/evidence/limitations.md']
      .map(route => `  <url><loc>${base}${route}</loc></url>`).join('\n');
    return res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });

  const api = express.Router();
  api.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    next();
  });
  api.use(rateLimit({ windowMs: 60_000, limit: 200, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many requests. Try again in a minute.' } }));
  api.use((req, _res, next) => {
    if (req.header('Sec-Fetch-Site') === 'cross-site') return next(new PrototypeError(403, 'Cross-site sandbox requests are disabled.'));
    if (req.method === 'POST' && !req.is('application/json')) return next(new PrototypeError(415, 'Send an application/json request.'));
    return next();
  });
  api.use(express.json({ limit: '7500kb' }));

  async function open(req: Request, res: Response) {
    const at = now();
    const current = workspaceId(req);
    const { id, workspace } = await store.open(current, at);
    if (id !== current) {
      res.cookie(COOKIE, id, { secure, httpOnly: true, sameSite: 'strict', path: '/api/prototype', maxAge: workspace.expiresAt - at });
    }
    return stateResponse(res, workspace, at);
  }

  const mutate = (apply: (workspace: Workspace, req: Request, at: number) => void) =>
    asyncRoute(async (req, res) => {
      const at = now();
      const id = workspaceId(req);
      if (!id) throw new PrototypeError(401, 'Open a sandbox workspace first.');
      const updated = await store.change(id, at, workspace => apply(workspace, req, at));
      return stateResponse(res, updated, at);
    });

  api.get('/state', asyncRoute(open));
  api.post('/actor', mutate((state, req) => { state.actor = actorSchema.parse(req.body.actor); }));
  api.post('/reset', mutate((state) => {
    state.actor = 'resident';
    state.reports = [];
    state.incidents = [];
    state.journey = null;
    delete state.privateNote;
    state.reportClockOffset = 0;
  }));
  api.post('/simulate-report-expiry', mutate(state => {
    if (state.actor !== 'resident') throw new PrototypeError(403, 'Switch to the commuter to simulate expiry.');
    state.reportClockOffset += 2 * 3_600_000 + 1000;
  }));
  api.post('/reports', mutate((state, req, at) => submitReport(state, submissionSchema.parse(req.body), at)));
  api.post('/reports/:id/action', mutate((state, req, at) =>
    changeReport(state, idSchema.parse(req.params.id), reportActionSchema.parse(req.body), at)));
  api.delete('/reports/:id', mutate((state, req) => deleteReport(state, idSchema.parse(req.params.id))));
  api.post('/journey', mutate((state, req, at) => startJourney(state, journeyStartSchema.parse(req.body), at)));
  api.post('/journey/action', mutate((state, req, at) => changeJourney(state, journeyActionSchema.parse(req.body), at)));

  api.post('/private-note', mutate((state, req, at) => {
    if (state.actor !== 'resident') throw new PrototypeError(403, 'This note is private to the commuter.');
    state.privateNote = { ...privateNoteSchema.parse(req.body), updatedAt: at };
  }));
  api.delete('/private-note', mutate(state => {
    if (state.actor !== 'resident') throw new PrototypeError(403, 'This note is private to the commuter.');
    delete state.privateNote;
  }));

  api.post('/draft',
    rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Draft limit reached. Continue with manual entry.' } }),
    asyncRoute(async (req, res) => {
      const id = workspaceId(req);
      if (!id) throw new PrototypeError(401, 'Open a sandbox workspace first.');
      await store.change(id, now(), workspace => {
        if (workspace.actor !== 'resident') throw new PrototypeError(403, 'Switch to the commuter to draft a report.');
      });
      if (!provider) throw new PrototypeError(503, 'Gemini is not configured for this sandbox. Continue with manual entry.');
      const output = await provider(draftRequestSchema.parse(req.body));
      return res.json({ draft: draftSchema.parse(output.draft), model: output.model });
    })
  );

  api.get('/sentinel/incidents', asyncRoute(async (req, res) => {
    const id = workspaceId(req);
    if (!id) throw new PrototypeError(401, 'Open a sandbox workspace first.');
    const at = now();
    const { workspace } = await store.open(id, at);
    return res.json({
      incidents: workspace.actor === 'resident' ? (workspace.incidents ?? []) : [],
      aiAvailable: Boolean(sentinelProvider),
      storage: store.mode,
    });
  }));

  const handleSentinelIntake = (allowManualFallback: boolean) => asyncRoute(async (req, res) => {
    const at = now();
    const id = workspaceId(req);
    if (!id) throw new PrototypeError(401, 'Open a sandbox workspace first.');
    const parsedInput = sentinelAnalyzeRequestSchema.parse(req.body);
    const { workspace } = await store.open(id, at);
    if (workspace.actor !== 'resident') {
      throw new PrototypeError(403, 'Switch to the commuter account to analyze an incident.');
    }
    const incident = await buildSentinelIncident({
      input: parsedInput,
      workspace,
      now: at,
      provider: sentinelProvider,
      allowManualFallback,
    });
    const updated = await store.change(id, at, (current) => {
      if (current.actor !== 'resident') throw new PrototypeError(403, 'Switch to the commuter account to analyze an incident.');
      current.incidents = current.incidents ?? [];
      if (incident.requestId && current.incidents.some((item) => item.requestId === incident.requestId)) {
        return;
      }
      if (current.incidents.length >= 25) {
        current.incidents.shift();
      }
      current.incidents.push(incident);
    });
    return res.json({ incident, workspace: { ...workspaceView(updated, at), actors, aiAvailable: Boolean(provider || sentinelProvider), storage: store.mode } });
  });

  api.post(
    '/sentinel/analyze',
    rateLimit({ windowMs: 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Analysis limit reached. Use manual entry or wait a minute.' } }),
    handleSentinelIntake(false)
  );
  api.post(
    '/sentinel/manual',
    rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many requests. Try again in a minute.' } }),
    handleSentinelIntake(true)
  );
  api.post(
    '/sentinel/incidents/:id/actions',
    rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many action requests. Try again in a minute.' } }),
    asyncRoute(async (req, res) => {
      const at = now();
      const id = workspaceId(req);
      if (!id) throw new PrototypeError(401, 'Open a sandbox workspace first.');
      const incidentId = idSchema.parse(req.params.id);
      const actionInput = incidentActionExecuteSchema.parse(req.body);
      const { workspace: preCheck } = await store.open(id, at);
      const existingIncident = (preCheck.incidents ?? []).find((item) => item.id === incidentId);
      const prefetchedFacilities =
        actionInput.actionType === 'locate_nearby_assistance_facilities'
          ? (await retrievePublicContext({
              segment: actionInput.segment ?? existingIncident?.locationContext.segment ?? 'station_approach',
            })).facilities
          : undefined;
      let resultPayload: unknown;
      let resultMessage = 'Action recorded.';
      let updatedIncident: unknown;
      const persisted = await store.change(id, at, (current) => {
        const outcome = executeIncidentAction({
          workspace: current,
          incidentId,
          input: actionInput,
          now: at,
          prefetchedFacilities,
        });
        resultPayload = outcome.payload;
        resultMessage = outcome.message;
        updatedIncident = outcome.incident;
      });
      return res.json({
        incident: updatedIncident,
        message: resultMessage,
        payload: resultPayload ?? null,
        workspace: { ...workspaceView(persisted, at), actors, aiAvailable: Boolean(provider || sentinelProvider), storage: store.mode },
      });
    })
  );
  api.delete('/sentinel/incidents/:id', mutate((state, req) => {
    if (state.actor !== 'resident') throw new PrototypeError(403, 'Switch to the commuter account to delete an incident.');
    const incidentId = idSchema.parse(req.params.id);
    state.incidents = (state.incidents ?? []).filter((item) => item.id !== incidentId);
  }));
  api.post(
    '/sentinel/smoke',
    rateLimit({ windowMs: 60_000, limit: 4, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Smoke probe rate-limited. Wait a minute.' } }),
    asyncRoute(async (_req, res) => {
      const smoke = await runLiveGeminiSmoke(validKey, model ?? undefined);
      return res.status(smoke.ok ? 200 : smoke.configured ? 503 : 200).json(smoke);
    })
  );

  api.use((_req, res) => { res.status(404).json({ error: 'Sandbox endpoint not found.' }); });
  api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof PrototypeError) return res.status(error.status).json({ error: error.message });
    if (error instanceof ZodError) return res.status(400).json({ error: 'Check the submitted fields.', fields: error.issues.map(issue => issue.path.join('.')) });
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 413) {
      return res.status(413).json({ error: 'The request is too large. Use an image under 2 MB.' });
    }
    if (error instanceof SyntaxError) return res.status(400).json({ error: 'The JSON request could not be parsed.' });
    return res.status(503).json({ error: 'The sandbox is temporarily unavailable.' });
  });
  router.use('/api/prototype', api);
  return router;
}
