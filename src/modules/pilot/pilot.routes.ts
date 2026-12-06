import { Router } from 'express';
import { pilotController } from './pilot.controller';
import { authenticate, requireRoles } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// Pilot Participant Enrollment (Authenticated user)
router.post('/participants/register', authenticate, standardRateLimiter, (req, res, next) =>
  pilotController.registerParticipant(req, res, next)
);

// Pilot Areas and Coverage (Authenticated user)
router.get('/areas', authenticate, standardRateLimiter, (req, res, next) =>
  pilotController.getPilotAreas(req, res, next)
);

// Administrator-Only Pilot Dashboard Overview
router.get('/overview', authenticate, requireRoles(['admin']), (req, res, next) =>
  pilotController.getOverview(req, res, next)
);

// Administrator-Only AI Model Monitoring Metrics
router.get('/model-monitor', authenticate, requireRoles(['admin']), (req, res, next) =>
  pilotController.getModelMonitor(req, res, next)
);

export const pilotRoutes = router;
