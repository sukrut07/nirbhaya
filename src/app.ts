import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { env } from './config/environment';
import { db } from './config/firebase';
import { errorHandler } from './middleware/error.middleware';
import { correlationIdMiddleware } from './middleware/correlationId';
import { authRoutes } from './modules/auth/auth.routes';
import { contactsRoutes } from './modules/contacts/contacts.routes';
import { communityRoutes } from './modules/community/community.routes';
import { messagingRoutes } from './modules/messaging/messaging.routes';
import { emergencyRoutes } from './modules/emergency/emergency.routes';
import { mapsRoutes } from './modules/maps/maps.routes';
import { aiRoutes } from './modules/ai/ai.routes';
import { reportsRoutes } from './modules/reports/reports.routes';
import { threatRoutes } from './modules/threat/threat.routes';
import { pilotRoutes } from './modules/pilot/pilot.routes';
import { successResponse } from './utils/response';
import { NotFoundError } from './utils/errors';
import { logger } from './utils/logger';
import { createPrototypeRouter } from './prototype/routes';

const app: Application = express();

function resolveGitCommit(): string {
  if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT.slice(0, 8);
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}
const BUILD_COMMIT = resolveGitCommit();

// Security middlewares (allow OSM tiles, Google Maps SDK, Google/local fonts, and Auth Emulator in local dev)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        mediaSrc: ["'self'", "blob:"],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://*.tile.openstreetmap.org',
          'https://unpkg.com',
          'https://maps.googleapis.com',
          'https://maps.gstatic.com',
          'https://*.ggpht.com',
          'https://*.googleusercontent.com',
        ],
        connectSrc: [
          "'self'",
          'http://127.0.0.1:9099',
          'http://localhost:9099',
          'http://127.0.0.1:8080',
          'https://identitytoolkit.googleapis.com',
          'https://securetoken.googleapis.com',
          'https://router.project-osrm.org',
          'https://nominatim.openstreetmap.org',
          'https://maps.googleapis.com',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://fonts.googleapis.com', 'data:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://unpkg.com'],
        scriptSrc: ["'self'", 'https://maps.googleapis.com', 'https://maps.gstatic.com'],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
  })
);

// CORS configuration (allows configured origins, Vercel preview/production URLs, and same-origin SPA calls)
const allowedOrigins = new Set(
  env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
  const trimmed = host?.trim();
  if (trimmed) {
    allowedOrigins.add(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  }
}

function isSameRequestHost(origin: string, hostHeader?: string): boolean {
  if (!hostHeader) return false;
  try {
    const parsedOrigin = new URL(origin);
    const requestHost = hostHeader.split(',')[0]?.trim().toLowerCase();
    return Boolean(requestHost) && parsedOrigin.host.toLowerCase() === requestHost;
  } catch {
    return false;
  }
}

export function isCorsOriginAllowed(
  origin: string | undefined,
  hostHeader: string | string[] | undefined,
  configuredOrigins: ReadonlySet<string> = allowedOrigins
): boolean {
  if (!origin || configuredOrigins.has('*') || configuredOrigins.has(origin)) {
    return true;
  }
  const primaryHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  return isSameRequestHost(origin, primaryHost);
}

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const hostHeader = req.headers['x-forwarded-host'] ?? req.headers.host;

    if (isCorsOriginAllowed(origin, hostHeader)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error('Blocked by CORS policy'));
  })
);

// Mount sandbox API & /prototype + /evaluation without overriding product /dashboard
app.use(createPrototypeRouter({ mountDashboardRoute: false }));

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Correlation ID for distributed tracing
app.use(correlationIdMiddleware);

// Request logging
app.use((req: Request, res: Response, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`, {
      correlationId: (req as any).correlationId,
      statusCode: res.statusCode,
    });
  });
  next();
});

// Preserve legacy static templates explicitly under /legacy while preventing / hijacking
const publicDir = path.resolve(process.cwd(), 'public');
app.use('/legacy', express.static(publicDir));
app.get(['/legacy', '/legacy/*'], (req: Request, res: Response, next) => {
  const rel = req.path.replace(/^\/legacy\/?/, '') || 'index.html';
  const candidate = path.resolve(publicDir, rel);
  if (
    (candidate === publicDir || candidate.startsWith(publicDir + path.sep)) &&
    existsSync(candidate) &&
    statSync(candidate).isFile()
  ) {
    return res.sendFile(candidate);
  }
  return next();
});
app.use(express.static(publicDir, { index: false }));

// Keep the legacy process probe compatible without implying dependency readiness.
const healthCheckHandler = (_req: Request, res: Response) => {
  successResponse(res, { status: 'healthy' }, 200, 'NIRBHAYA process responding');
};

app.get('/health', healthCheckHandler);

// Real backend + database connectivity check (never hardcoded)
app.get('/api/system/status', async (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(
    env.GEMINI_API_KEY && !/placeholder|^test-/i.test(env.GEMINI_API_KEY)
  );
  const elevenLabsConfigured = Boolean(
    env.ELEVENLABS_API_KEY && !/placeholder|^test-/i.test(env.ELEVENLABS_API_KEY)
  );
  let databaseStatus: 'verified' | 'unconfigured' | 'failed' = 'unconfigured';
  let databaseError: string | undefined;
  let timeoutId: NodeJS.Timeout | undefined;
  const hasFirestoreCredentials = Boolean(
    env.USE_FIREBASE_EMULATORS ||
    env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    process.env.K_SERVICE ||
    process.env.FUNCTION_TARGET
  );
  if (hasFirestoreCredentials) {
    try {
      await Promise.race([
        db.collection('_system').doc('health').get(),
        new Promise((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('Database probe timed out')), 4000);
        }),
      ]);
      databaseStatus = 'verified';
    } catch (err: unknown) {
      databaseStatus = 'failed';
      databaseError = err instanceof Error ? err.message : 'Database connection unavailable';
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  res.status(200).json({
    api: 'verified',
    database: databaseStatus,
    databaseMode: env.USE_FIREBASE_EMULATORS ? 'firestore-emulator' : 'firestore',
    authMode: env.USE_FIREBASE_EMULATORS ? 'firebase-auth-emulator' : 'firebase-auth',
    prototypeStorage: process.env.PROTOTYPE_FIRESTORE_PROJECT ? 'firestore' : 'memory',
    geminiConfigured,
    elevenLabsConfigured,
    buildCommit: BUILD_COMMIT,
    ...(databaseError ? { databaseError } : {}),
  });
});

// Safe non-secret client Maps initialization status (never leaks server GOOGLE_MAPS_API_KEY)
app.get('/api/system/maps-config', (_req: Request, res: Response) => {
  const serverMapsConfigured = Boolean(
    env.GOOGLE_MAPS_API_KEY &&
      env.GOOGLE_MAPS_API_KEY !== 'AIzaSyPlaceholderForGoogleMapsApiKey' &&
      env.GOOGLE_MAPS_API_KEY !== 'test-maps-key'
  );
  const browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY;
  const validBrowserKey =
    browserKey && !/placeholder|^test-/i.test(browserKey) ? browserKey : null;

  res.status(200).json({
    serverRoutesApiConfigured: serverMapsConfigured,
    googleMapsBrowserKey: validBrowserKey,
    defaultCenter: { lat: 18.5246, lng: 73.8415 },
    defaultZoom: 13,
    libraries: ['places', 'marker', 'geometry'],
    fallbackProvider: 'openstreetmap_leaflet',
  });
});

// API v1 Routers
const apiV1Router = express.Router();

// Mount health check inside /api/v1 as well
apiV1Router.get('/health', healthCheckHandler);

// Mount modules
apiV1Router.use('/users', authRoutes);
apiV1Router.use('/threat', threatRoutes);
apiV1Router.use('/pilot', pilotRoutes);
apiV1Router.use('/', contactsRoutes);
apiV1Router.use('/', communityRoutes);
apiV1Router.use('/', messagingRoutes);
apiV1Router.use('/', emergencyRoutes);
apiV1Router.use('/', mapsRoutes);
apiV1Router.use('/', aiRoutes);
apiV1Router.use('/', reportsRoutes);

// Base route for v1
app.use('/api/v1', apiV1Router);

// Serve built React + Vite product frontend when available
const webDistDir = path.join(process.cwd(), 'frontend', 'web', 'dist');
const webAssetsDir = path.join(webDistDir, 'assets');
const webIndexPath = path.join(webDistDir, 'index.html');
if (existsSync(webDistDir)) {
  if (!process.env.VERCEL && existsSync(webAssetsDir)) {
    app.get('/assets/:file', (req: Request, res: Response, next) => {
      if (!req.headers['accept-encoding']?.includes('gzip')) return next();
      const fileName = path.basename(req.params.file);
      if (fileName !== req.params.file || (!fileName.endsWith('.js') && !fileName.endsWith('.css'))) {
        return next();
      }
      const candidate = path.resolve(webAssetsDir, fileName);
      if (!candidate.startsWith(webAssetsDir + path.sep) || !existsSync(candidate) || !statSync(candidate).isFile()) {
        return next();
      }
      const gzipped = gzipSync(readFileSync(candidate));
      res.set({
        'Content-Type': fileName.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css; charset=utf-8',
        'Content-Encoding': 'gzip',
        Vary: 'Accept-Encoding',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      return res.send(gzipped);
    });
  }
  app.use(express.static(webDistDir, { index: false }));
}

app.get('*', (req: Request, res: Response, next) => {
  if (
    req.path.startsWith('/api') ||
    req.path.startsWith('/prototype') ||
    req.path.startsWith('/evaluation') ||
    req.path.startsWith('/evidence') ||
    req.path.startsWith('/legacy')
  ) {
    return next();
  }
  if (existsSync(webIndexPath) && req.accepts('html')) {
    return res.sendFile(webIndexPath);
  }
  return next();
});

// 404 Catch-all handler
app.use((req: Request, res: Response, next) => {
  next(new NotFoundError(`Resource not found at ${req.method} ${req.path}`, 'ENDPOINT_NOT_FOUND'));
});

// Global error handling middleware
app.use(errorHandler);

export { app, apiV1Router };
export default app;
