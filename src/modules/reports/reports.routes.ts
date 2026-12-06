import { Router } from 'express';
import { reportsController } from './reports.controller';
import { authenticate, requireRoles } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

router.use(['/reports', '/evidence', '/civic', '/notifications'], authenticate);

// Public Infrastructure Reports
router.post('/reports', standardRateLimiter, (req, res, next) => reportsController.createReport(req, res, next));
router.get('/reports', (req, res, next) => reportsController.listReports(req, res, next));
router.get('/reports/:id', (req, res, next) => reportsController.getReportById(req, res, next));
router.post('/reports/:id/verify', standardRateLimiter, (req, res, next) =>
  reportsController.verifyReport(req, res, next)
);

// Private Evidence Vault (Owner only, strictly isolated)
router.post('/evidence', standardRateLimiter, (req, res, next) =>
  reportsController.createPrivateEvidence(req, res, next)
);
router.get('/evidence', (req, res, next) => reportsController.listPrivateEvidence(req, res, next));
router.get('/evidence/:id', (req, res, next) => reportsController.getPrivateEvidenceById(req, res, next));
router.delete('/evidence/:id', (req, res, next) => reportsController.deletePrivateEvidence(req, res, next));

// Civic Institutional Dashboard (Requires civic_agent or admin role for write actions)
router.get('/civic/dashboard', (req, res, next) => reportsController.getCivicDashboard(req, res, next));
router.post('/civic/cases', requireRoles(['civic_agent', 'admin']), (req, res, next) =>
  reportsController.createCivicCase(req, res, next)
);
router.patch('/civic/cases/:id', requireRoles(['civic_agent', 'admin']), (req, res, next) =>
  reportsController.updateCivicCase(req, res, next)
);

// Notifications
router.get('/notifications', (req, res, next) => reportsController.listNotifications(req, res, next));
router.patch('/notifications/:id/read', (req, res, next) =>
  reportsController.markNotificationRead(req, res, next)
);

export const reportsRoutes = router;
