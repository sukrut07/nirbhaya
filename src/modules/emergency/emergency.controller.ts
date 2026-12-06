import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { emergencyService } from './emergency.service';
import {
  startSafetySessionSchema,
  heartbeatSchema,
  checkinSchema,
  createSOSSchema,
  acknowledgeSOSSchema,
  cancelAlertSchema,
  expectedShutdownSchema,
  endSafetySessionSchema,
} from '../../validators/emergency.validator';
import { successResponse } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';

export class EmergencyController {
  async startSafetySession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = startSafetySessionSchema.parse(req.body);
      const session = await emergencyService.startSafetySession(req.user.uid, validated);
      successResponse(res, session, 201, 'Safety session started successfully');
    } catch (error) {
      next(error);
    }
  }

  async recordHeartbeat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = heartbeatSchema.parse(req.body);
      const result = await emergencyService.recordHeartbeat(req.user.uid, id, validated);
      successResponse(res, result, 200, 'Heartbeat recorded');
    } catch (error) {
      next(error);
    }
  }

  async checkin(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = checkinSchema.parse(req.body);
      const session = await emergencyService.checkin(req.user.uid, id, validated);
      successResponse(res, session, 200, 'Check-in confirmed successfully');
    } catch (error) {
      next(error);
    }
  }

  async endSafetySession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = endSafetySessionSchema.parse(req.body);
      await emergencyService.endSafetySession(req.user.uid, id, validated.reason);
      successResponse(res, null, 200, 'Safety session ended safely. Location sharing revoked.');
    } catch (error) {
      next(error);
    }
  }

  async recordExpectedShutdown(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = expectedShutdownSchema.parse(req.body);
      const result = await emergencyService.recordExpectedShutdown(req.user.uid, id, validated);
      successResponse(res, result, 200, 'Expected device shutdown recorded');
    } catch (error) {
      next(error);
    }
  }

  async triggerSOS(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createSOSSchema.parse(req.body);
      const alert = await emergencyService.triggerSOS(req.user.uid, validated);
      successResponse(res, alert, 201, 'Emergency SOS dispatched to authorized contacts');
    } catch (error) {
      next(error);
    }
  }

  async getAlertById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const alert = await emergencyService.getAlertById(id, req.user.uid);
      successResponse(res, alert, 200, 'Emergency alert retrieved');
    } catch (error) {
      next(error);
    }
  }

  async acknowledgeAlert(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = acknowledgeSOSSchema.parse(req.body);
      const alert = await emergencyService.acknowledgeAlert(id, validated.contactId, req.user.uid);
      successResponse(res, alert, 200, 'Alert acknowledged successfully');
    } catch (error) {
      next(error);
    }
  }

  async cancelAlert(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = cancelAlertSchema.parse(req.body);
      const alert = await emergencyService.cancelAlert(req.user.uid, id, validated.cancellationReason);
      successResponse(res, alert, 200, 'Emergency alert marked cancelled. All Clear broadcast.');
    } catch (error) {
      next(error);
    }
  }

  async escalateOverdueSessions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // Cloud Tasks or Admin trigger for durable periodic escalation
      const result = await emergencyService.escalateOverdueSafetySessions();
      successResponse(res, result, 200, 'Safety session escalation evaluation completed');
    } catch (error) {
      next(error);
    }
  }

  async getActiveSession(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const session = await emergencyService.getActiveSafetySession(req.user.uid);
      successResponse(res, session, 200, 'Active safety session retrieved');
    } catch (error) {
      next(error);
    }
  }

  async listAlerts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const limit = req.query.limit ? Math.min(50, parseInt(req.query.limit as string, 10) || 20) : 20;
      const alerts = await emergencyService.listUserAlerts(req.user.uid, limit);
      successResponse(res, alerts, 200, 'Emergency alert history retrieved');
    } catch (error) {
      next(error);
    }
  }
}

export const emergencyController = new EmergencyController();
