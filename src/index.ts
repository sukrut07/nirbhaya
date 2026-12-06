import { onRequest } from 'firebase-functions/v2/https';
import { app } from './app';
import { env } from './config/environment';
import { logger } from './utils/logger';

// Export Cloud Functions Gen 2 entrypoint (optimized for Mumbai region asia-south1)
export const api = onRequest(
  {
    region: 'asia-south1',
    memory: '512MiB',
    timeoutSeconds: 60,
    minInstances: 0,
    maxInstances: 50,
    cors: true,
  },
  app
);

// Start standalone HTTP server when executed directly (local development, Docker, Cloud Run)
if (
  process.env.NODE_ENV !== 'test' &&
  !process.env.VERCEL &&
  (!process.env.FUNCTION_TARGET || process.env.FUNCTION_TARGET === 'api')
) {
  const port = env.PORT || 8080;
  app.listen(port, () => {
    logger.info(`NIRBHAYA backend service listening on port ${port} in ${env.NODE_ENV} mode`);
  });
}

export default app;
