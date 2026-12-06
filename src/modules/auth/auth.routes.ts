import { Router } from 'express';
import { authController } from './auth.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// Apply auth middleware to all user/auth endpoints
router.use(authenticate);

// Profile endpoints
router.post('/profile', standardRateLimiter, (req, res, next) => authController.createProfile(req, res, next));
router.get('/me', (req, res, next) => authController.getMe(req, res, next));
router.patch('/me', standardRateLimiter, (req, res, next) => authController.updateMe(req, res, next));
router.delete('/me', (req, res, next) => authController.deleteMe(req, res, next));
router.get('/me/deletion-status', (req, res, next) => authController.getErasureStatus(req, res, next));

// Moderation & safety actions
router.post('/block', standardRateLimiter, (req, res, next) => authController.blockUser(req, res, next));
router.post('/report', standardRateLimiter, (req, res, next) => authController.reportUser(req, res, next));

export const authRoutes = router;
