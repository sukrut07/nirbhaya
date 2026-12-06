import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { messagingService } from './messaging.service';
import { createConversationSchema, sendMessageSchema } from '../../validators/messaging.validator';
import { successResponse } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';

export class MessagingController {
  async createConversation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createConversationSchema.parse(req.body);
      const conv = await messagingService.createConversation(req.user.uid, validated);
      successResponse(res, conv, 201, 'Conversation created successfully');
    } catch (error) {
      next(error);
    }
  }

  async listConversations(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const convs = await messagingService.listConversations(req.user.uid);
      successResponse(res, convs, 200, 'Conversations retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async sendMessage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = sendMessageSchema.parse(req.body);
      const msg = await messagingService.sendMessage(req.user.uid, validated);
      successResponse(res, msg, 201, 'Message sent successfully');
    } catch (error) {
      next(error);
    }
  }

  async listMessages(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const messages = await messagingService.listMessages(req.user.uid, id, limit);
      successResponse(res, messages, 200, 'Messages retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const messagingController = new MessagingController();
