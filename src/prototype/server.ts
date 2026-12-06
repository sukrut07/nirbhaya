import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { createPrototypeRouter } from './routes';

export function createPrototypeApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }));
  app.get('/', (_req, res) => res.redirect(302, '/dashboard'));
  app.use(createPrototypeRouter());
  app.use((_req, res) => res.status(404).type('text/plain').send('Page not found.'));
  return app;
}

if (require.main === module && !process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 8080);
  createPrototypeApp().listen(port, '0.0.0.0', () => {
    console.info(`Nirbhaya sandbox listening on port ${port}`);
  });
}

export default createPrototypeApp();
