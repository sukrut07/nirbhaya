import { Router } from 'express';
import { aiController } from './ai.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

router.use('/ai', authenticate);

// Multilingual AI Endpoints
router.post('/ai/translate', standardRateLimiter, (req, res, next) => aiController.translate(req, res, next));
router.post('/ai/moderate', standardRateLimiter, (req, res, next) => aiController.moderate(req, res, next));
router.post('/ai/transcribe', standardRateLimiter, (req, res, next) => aiController.transcribe(req, res, next));
router.post('/ai/structure-report', standardRateLimiter, (req, res, next) =>
  aiController.structureReport(req, res, next)
);

export const aiRoutes = router;
