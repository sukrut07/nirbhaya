import { Router } from 'express';
import { threatController } from './threat.controller';
import { authenticate, optionalAuthenticate, requireRoles } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// 1. Real-time Threat Assessment
router.post('/assess', optionalAuthenticate, standardRateLimiter, (req, res, next) =>
  threatController.assessThreat(req, res, next)
);

// 2. Nearby Hazards & Assistance Amenities
router.get('/nearby', optionalAuthenticate, standardRateLimiter, (req, res, next) =>
  threatController.getNearby(req, res, next)
);

// 3. Candidate Route Risk Comparison
router.post('/routes', optionalAuthenticate, standardRateLimiter, (req, res, next) =>
  threatController.evaluateRoutes(req, res, next)
);

// 4. Proactive Safety Alerts
router.get('/alerts', optionalAuthenticate, standardRateLimiter, (req, res, next) =>
  threatController.getAlerts(req, res, next)
);

// 4b. Personalized Alert Preferences & Management (Authenticated)
router.get('/alert-preferences', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.getAlertPreferences(req, res, next)
);
router.patch('/alert-preferences', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.updateAlertPreferences(req, res, next)
);
router.get('/alert-history', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.getAlertHistory(req, res, next)
);
router.post('/alerts/:id/dismiss', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.dismissAlert(req, res, next)
);
router.post('/alerts/:id/feedback', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.recordAlertFeedback(req, res, next)
);

// 5. Perceptual Feedback for Calibration (Requires authenticated user)
router.post('/feedback', authenticate, standardRateLimiter, (req, res, next) =>
  threatController.recordFeedback(req, res, next)
);

// 6. Public Model Card Metadata & Invariants
router.get('/model-info', standardRateLimiter, (req, res, next) =>
  threatController.getModelInfo(req, res, next)
);

// 7. Model Benchmark Summary
router.get('/benchmark-summary', standardRateLimiter, (req, res, next) =>
  threatController.getBenchmarkSummary(req, res, next)
);

// 8. Admin: Dataset Ingestion Pipeline
router.post('/ingest', authenticate, requireRoles(['admin']), (req, res, next) =>
  threatController.ingestDataset(req, res, next)
);

// 9. Admin: Quarantined Records
router.get('/quarantine', authenticate, requireRoles(['admin']), (req, res, next) =>
  threatController.getQuarantineRecords(req, res, next)
);

// 10. Admin: Ingestion Audit Logs
router.get('/ingestion-logs', authenticate, requireRoles(['admin']), (req, res, next) =>
  threatController.getIngestionLogs(req, res, next)
);

export const threatRoutes = router;
