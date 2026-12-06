import { Router } from 'express';
import { emergencyController } from './emergency.controller';
import { authenticate, requireRoles } from '../../middleware/auth.middleware';
import { strictRateLimiter, standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

router.use(['/safety', '/sos'], authenticate);

// Safety Sessions
router.get('/safety/sessions/active', standardRateLimiter, (req, res, next) =>
  emergencyController.getActiveSession(req, res, next)
);
router.post('/safety/sessions', standardRateLimiter, (req, res, next) =>
  emergencyController.startSafetySession(req, res, next)
);
router.post('/safety/sessions/:id/heartbeat', (req, res, next) =>
  emergencyController.recordHeartbeat(req, res, next)
);
router.post('/safety/sessions/:id/checkin', standardRateLimiter, (req, res, next) =>
  emergencyController.checkin(req, res, next)
);
router.post('/safety/sessions/:id/shutdown', standardRateLimiter, (req, res, next) =>
  emergencyController.recordExpectedShutdown(req, res, next)
);
router.post('/safety/sessions/:id/end', standardRateLimiter, (req, res, next) =>
  emergencyController.endSafetySession(req, res, next)
);

// Durable scheduled escalation evaluation (Invoked by Cloud Tasks / Cloud Scheduler or Admin)
router.post('/safety/escalate', requireRoles(['admin']), (req, res, next) =>
  emergencyController.escalateOverdueSessions(req, res, next)
);

// Emergency SOS (Protected by strict rate limiter)
router.get('/sos', standardRateLimiter, (req, res, next) =>
  emergencyController.listAlerts(req, res, next)
);
router.post('/sos', strictRateLimiter, (req, res, next) =>
  emergencyController.triggerSOS(req, res, next)
);
router.get('/sos/:id', (req, res, next) => emergencyController.getAlertById(req, res, next));
router.post('/sos/:id/acknowledge', standardRateLimiter, (req, res, next) =>
  emergencyController.acknowledgeAlert(req, res, next)
);
router.post('/sos/:id/cancel', standardRateLimiter, (req, res, next) =>
  emergencyController.cancelAlert(req, res, next)
);

export const emergencyRoutes = router;
