import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { pilotPlatformService } from '../../services/pilotPlatform.service';
import { successResponse } from '../../utils/response';
import { z } from 'zod';

const registerParticipantSchema = z.object({
  cohort: z.enum(['pune_student', 'pune_it_commuter', 'pune_transit_pedestrian', 'general']),
  pilotAreaKey: z.string().min(2).max(50),
  hasConsented: z.boolean(),
});

export class PilotController {
  /**
   * Get administrator-only Pune Pilot overview
   */
  async getOverview(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const overview = await pilotPlatformService.getPilotOverview();
      successResponse(res, overview, 200, 'Pune pilot overview retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get AI model monitoring telemetry (distinguishing synthetic, scenario, and real pilot metrics)
   */
  async getModelMonitor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const metrics = await pilotPlatformService.getModelMonitoringMetrics();
      successResponse(res, metrics, 200, 'AI model monitoring metrics retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Register authenticated user as a pilot participant with research consent
   */
  async registerParticipant(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const validated = registerParticipantSchema.parse(req.body);
      const participant = await pilotPlatformService.registerParticipant(
        userId,
        validated.cohort,
        validated.pilotAreaKey,
        validated.hasConsented
      );
      successResponse(res, participant, 201, 'Volunteer enrolled in Pune pilot successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get list of Pune pilot corridors and data coverage
   */
  async getPilotAreas(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const overview = await pilotPlatformService.getPilotOverview();
      successResponse(
        res,
        {
          areas: overview.areaSummaries.map((a) => ({
            areaKey: a.areaKey,
            displayName: a.displayName,
            dataCoveragePercentage: a.dataCoveragePercentage,
            observationFreshnessHours: a.observationFreshnessHours,
          })),
        },
        200,
        'Pilot areas and coverage retrieved'
      );
    } catch (error) {
      next(error);
    }
  }
}

export const pilotController = new PilotController();
