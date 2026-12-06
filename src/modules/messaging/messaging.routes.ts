import { Router } from 'express';
import { messagingController } from './messaging.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

router.use(['/conversations', '/messages'], authenticate);

// Conversations
router.post('/conversations', standardRateLimiter, (req, res, next) =>
  messagingController.createConversation(req, res, next)
);
router.get('/conversations', (req, res, next) => messagingController.listConversations(req, res, next));

// Messages
router.post('/messages', standardRateLimiter, (req, res, next) =>
  messagingController.sendMessage(req, res, next)
);
router.get('/conversations/:id/messages', (req, res, next) =>
  messagingController.listMessages(req, res, next)
);

export const messagingRoutes = router;
