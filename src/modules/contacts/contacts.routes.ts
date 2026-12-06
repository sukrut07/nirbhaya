import { Router } from 'express';
import { contactsController } from './contacts.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { standardRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

router.use(['/contacts', '/circles', '/privacy'], authenticate);

// Contacts
router.post('/contacts', standardRateLimiter, (req, res, next) => contactsController.addContact(req, res, next));
router.get('/contacts', (req, res, next) => contactsController.listContacts(req, res, next));
router.delete('/contacts/:id', (req, res, next) => contactsController.deleteContact(req, res, next));

// Circles
router.post('/circles', standardRateLimiter, (req, res, next) => contactsController.createCircle(req, res, next));
router.get('/circles', (req, res, next) => contactsController.listCircles(req, res, next));

// Privacy Preferences
router.patch('/privacy/preferences', standardRateLimiter, (req, res, next) =>
  contactsController.updatePrivacyPreferences(req, res, next)
);

export const contactsRoutes = router;
