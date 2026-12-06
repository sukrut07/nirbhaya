import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { contactsService } from './contacts.service';
import {
  addTrustedContactSchema,
  createCircleSchema,
  updatePrivacyPreferencesSchema,
} from '../../validators/contacts.validator';
import { successResponse } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';

export class ContactsController {
  async addContact(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = addTrustedContactSchema.parse(req.body);
      const contact = await contactsService.addContact(req.user.uid, validated);
      successResponse(res, contact, 201, 'Trusted contact added successfully');
    } catch (error) {
      next(error);
    }
  }

  async listContacts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const contacts = await contactsService.listContacts(req.user.uid);
      successResponse(res, contacts, 200, 'Trusted contacts retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteContact(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      await contactsService.deleteContact(req.user.uid, id);
      successResponse(res, null, 200, 'Trusted contact deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async createCircle(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createCircleSchema.parse(req.body);
      const circle = await contactsService.createCircle(req.user.uid, validated);
      successResponse(res, circle, 201, 'Trusted circle created successfully');
    } catch (error) {
      next(error);
    }
  }

  async listCircles(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const circles = await contactsService.listCircles(req.user.uid);
      successResponse(res, circles, 200, 'Trusted circles retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async updatePrivacyPreferences(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = updatePrivacyPreferencesSchema.parse(req.body);
      const updated = await contactsService.updatePrivacyPreferences(req.user.uid, validated);
      successResponse(res, updated, 200, 'Privacy preferences updated successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const contactsController = new ContactsController();
