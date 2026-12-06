import { Router } from 'express';
import { mapsController } from './maps.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// Maps and Assistance Directory routes
router.get('/maps/nearby', authenticate, standardRateLimiter, (req, res, next) =>
  mapsController.getNearbyFacilities(req, res, next)
);
router.get('/maps/routes', authenticate, standardRateLimiter, (req, res, next) =>
  mapsController.calculateRoutes(req, res, next)
);
router.get('/maps/assistance-points', authenticate, standardRateLimiter, (req, res, next) =>
  mapsController.getAssistancePoints(req, res, next)
);

export const mapsRoutes = router;
