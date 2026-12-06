import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { reportsService } from './reports.service';
import {
  createReportSchema,
  verifyReportSchema,
  createPrivateEvidenceSchema,
  createCivicCaseSchema,
  updateCivicCaseSchema,
} from '../../validators/reports.validator';
import { successResponse } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';
import { db } from '../../config/firebase';

export class ReportsController {
  async createReport(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createReportSchema.parse(req.body);
      const report = await reportsService.createReport(req.user.uid, validated);
      successResponse(res, report, 201, 'Infrastructure report submitted successfully');
    } catch (error) {
      next(error);
    }
  }

  async listReports(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const issueType = req.query.issueType as string | undefined;
      const civicStatus = req.query.civicStatus as string | undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const isMod = req.user?.roles.includes('moderator') || req.user?.roles.includes('admin');

      const reports = await reportsService.listReports(issueType, civicStatus, limit, req.user?.uid, isMod);
      successResponse(res, reports, 200, 'Infrastructure reports retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getReportById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const isMod = req.user?.roles.includes('moderator') || req.user?.roles.includes('admin');
      const report = await reportsService.getReportById(id, req.user?.uid, isMod);
      successResponse(res, report, 200, 'Report retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async verifyReport(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = verifyReportSchema.parse(req.body);
      const result = await reportsService.verifyReport(req.user.uid, id, validated);
      successResponse(res, result, 200, 'Report verification recorded');
    } catch (error) {
      next(error);
    }
  }

  // Private Evidence Vault
  async createPrivateEvidence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createPrivateEvidenceSchema.parse(req.body);
      const evidence = await reportsService.createPrivateEvidence(req.user.uid, validated);
      successResponse(res, evidence, 201, 'Private evidence saved securely in encrypted vault');
    } catch (error) {
      next(error);
    }
  }

  async listPrivateEvidence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const items = await reportsService.listPrivateEvidence(req.user.uid);
      successResponse(res, items, 200, 'Private evidence list retrieved');
    } catch (error) {
      next(error);
    }
  }

  async getPrivateEvidenceById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const item = await reportsService.getPrivateEvidenceById(req.user.uid, id);
      successResponse(res, item, 200, 'Private evidence retrieved');
    } catch (error) {
      next(error);
    }
  }

  async deletePrivateEvidence(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      await reportsService.deletePrivateEvidence(req.user.uid, id);
      successResponse(res, null, 200, 'Private evidence deleted permanently');
    } catch (error) {
      next(error);
    }
  }

  // Civic Institutional Dashboard
  async getCivicDashboard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const orgId = typeof req.query.organisationId === 'string' ? req.query.organisationId : undefined;
      if (orgId) await reportsService.requireOrganisationAccess(orgId, req.user.uid);
      const dashboard = await reportsService.getCivicDashboard(orgId);
      successResponse(res, dashboard, 200, 'Civic institutional dashboard data retrieved');
    } catch (error) {
      next(error);
    }
  }

  async createCivicCase(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const validated = createCivicCaseSchema.parse(req.body);
      const civicCase = await reportsService.createCivicCase(req.user.uid, validated);
      successResponse(res, civicCase, 201, 'Civic resolution case opened');
    } catch (error) {
      next(error);
    }
  }

  async updateCivicCase(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const validated = updateCivicCaseSchema.parse(req.body);
      const updated = await reportsService.updateCivicCase(id, req.user.uid, validated);
      successResponse(res, updated, 200, 'Civic case updated successfully');
    } catch (error) {
      next(error);
    }
  }

  // Notifications
  async listNotifications(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const snap = await db
        .collection('notifications')
        .where('recipientUserId', '==', req.user.uid)
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();

      const notifs = snap.docs.map((d) => d.data());
      successResponse(res, notifs, 200, 'Notifications retrieved');
    } catch (error) {
      next(error);
    }
  }

  async markNotificationRead(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { id } = req.params;
      const ref = db.collection('notifications').doc(id);
      await ref.update({ isRead: true });
      successResponse(res, null, 200, 'Notification marked as read');
    } catch (error) {
      next(error);
    }
  }
}

export const reportsController = new ReportsController();
