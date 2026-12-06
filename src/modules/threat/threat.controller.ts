import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import {
  assessThreatSchema,
  evaluateRoutesSchema,
  threatFeedbackSchema,
  datasetIngestSchema,
  updateAlertPreferencesSchema,
  alertFeedbackSchema,
} from '../../validators/threat.validator';
import { threatFusionEngine } from '../../services/threatFusion.service';
import { routeRiskService } from '../../services/routeRisk.service';
import { safetyAlertService, AlertLanguage } from '../../services/safetyAlert.service';
import { personalizedAlertsService } from '../../services/personalizedAlerts.service';
import { datasetIngestionService } from '../../services/datasetIngestion.service';
import { modelBenchmarkService } from '../../services/modelBenchmark.service';
import { successResponse } from '../../utils/response';
import { BadRequestError } from '../../utils/errors';

export class ThreatController {
  /**
   * Assess real-time threat level for a coordinate or route corridor
   */
  async assessThreat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = assessThreatSchema.parse(req.body);
      const result = await threatFusionEngine.assessThreat(
        {
          latitude: validated.latitude,
          longitude: validated.longitude,
          districtName: validated.districtName,
          routeCoordinates: validated.routeCoordinates,
          isNightOverride: validated.isNightOverride,
        },
        req.user?.uid
      );

      successResponse(res, result, 200, 'Threat assessment generated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get nearby hazards and assistance amenities
   */
  async getNearby(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const lat = parseFloat(req.query.latitude as string);
      const lon = parseFloat(req.query.longitude as string);
      const radiusMeters = req.query.radiusMeters ? parseInt(req.query.radiusMeters as string, 10) : 1000;

      if (isNaN(lat) || isNaN(lon)) {
        throw new BadRequestError('Valid latitude and longitude query parameters are required');
      }

      const hazards = datasetIngestionService.getNearbyHazards(lat, lon, radiusMeters);
      const amenities = datasetIngestionService.getNearbyAmenities(lat, lon, radiusMeters);

      successResponse(
        res,
        {
          latitude: lat,
          longitude: lon,
          radiusMeters,
          hazards,
          amenities,
        },
        200,
        'Nearby infrastructure and hazard elements retrieved'
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Compare candidate route alternatives based on risk factors & assistance density
   */
  async evaluateRoutes(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = evaluateRoutesSchema.parse(req.body);
      const routes = await routeRiskService.evaluateRoutes(
        validated.origin,
        validated.destination,
        validated.candidates
      );

      successResponse(res, { routes }, 200, 'Route risk assessment comparison completed');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get proactive, non-alarmist safety alerts for a location
   */
  async getAlerts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const lat = parseFloat(req.query.latitude as string);
      const lon = parseFloat(req.query.longitude as string);
      const language = (req.query.language as AlertLanguage) || 'en';

      if (isNaN(lat) || isNaN(lon)) {
        throw new BadRequestError('Valid latitude and longitude query parameters are required');
      }

      const alerts = await safetyAlertService.getNearbyAlerts(lat, lon, 1000, language);
      successResponse(res, { alerts }, 200, 'Proactive safety alerts retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Record user perceptual feedback for calibration
   */
  async recordFeedback(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = threatFeedbackSchema.parse(req.body);
      const feedback = await threatFusionEngine.recordFeedback(
        validated.assessmentId,
        req.user?.uid || 'anonymous',
        {
          userPerception: validated.userPerception,
          actualIncidentOccurred: validated.actualIncidentOccurred,
          incidentType: validated.incidentType,
          notes: validated.notes,
        }
      );

      successResponse(res, feedback, 201, 'Threat assessment feedback recorded successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get public AI Model Card metadata & governing standards
   */
  async getModelInfo(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      successResponse(
        res,
        {
          modelName: 'NIRBHAYA AI Threat Intelligence Engine',
          version: '1.0.0',
          subModels: {
            modelA: 'Hyper-local Community & Infrastructure Hazard Model',
            modelB: 'NCRB Regional Historical Crime Context Model (Max 15% contribution)',
            modelC: 'Pedestrian & Transit Route Corridor Context Model',
            modelD: 'Multilingual Report Classification & Content Intelligence (Gemini + Deterministic Fallback)',
            modelE: 'Calibrated Threat Fusion Engine with Coverage Gating',
          },
          invariants: [
            'Zero Safe Claims: The engine never claims any route or location is 100% safe.',
            'Deterministic SOS Independence: AI is never on the critical path of emergency SOS dispatches.',
            'No Demographic Profiling: Caste, religion, or community composition are structurally excluded.',
            'Data Coverage Thresholding: Areas with coverage < 0.30 return UNKNOWN, never assumed GREEN.',
          ],
          disclaimer:
            'Advisory only. Conditions can change rapidly. NIRBHAYA never guarantees that any route or area is 100% safe.',
        },
        200,
        'Model architecture and governance info retrieved'
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get latest benchmark metrics summary
   */
  async getBenchmarkSummary(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const summary = await modelBenchmarkService.getLatestBenchmarkSummary();
      successResponse(res, { benchmarks: summary }, 200, 'Model benchmark summary retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Ingest datasets (Admin only)
   */
  async ingestDataset(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = datasetIngestSchema.parse(req.body);
      let result: { validCount: number; quarantinedCount: number };

      if (validated.datasetType === 'ncrb') {
        result = await datasetIngestionService.ingestNCRBDataset(validated.records);
      } else if (validated.datasetType === 'osm') {
        result = await datasetIngestionService.ingestOSMAmenities(validated.records);
      } else if (validated.datasetType === 'nirbhaya_hazard') {
        result = await datasetIngestionService.ingestHazardReports(validated.records);
      } else {
        // environmental
        let valid = 0;
        let quarantined = 0;
        for (const r of validated.records) {
          const ok = await datasetIngestionService.ingestEnvironmentalData(r);
          if (ok) valid++;
          else quarantined++;
        }
        result = { validCount: valid, quarantinedCount: quarantined };
      }

      successResponse(res, result, 200, `Dataset ${validated.datasetType} ingested successfully`);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get quarantined records (Admin only)
   */
  async getQuarantineRecords(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const records = await datasetIngestionService.getQuarantineRecords(limit);
      successResponse(res, { records }, 200, 'Quarantined dataset records retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get dataset ingestion audit logs (Admin only)
   */
  async getIngestionLogs(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const logs = await datasetIngestionService.getIngestionLogs(limit);
      successResponse(res, { logs }, 200, 'Dataset ingestion logs retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get user-configurable alert preferences
   */
  async getAlertPreferences(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const prefs = await personalizedAlertsService.getUserPreferences(userId);
      successResponse(res, prefs, 200, 'User alert preferences retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update user alert preferences (quiet hours, severity, types)
   */
  async updateAlertPreferences(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const validated = updateAlertPreferencesSchema.parse(req.body);
      const updated = await personalizedAlertsService.updateUserPreferences(userId, validated as any);
      successResponse(res, updated, 200, 'User alert preferences updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get personalized alert notification history
   */
  async getAlertHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 30;
      const history = await personalizedAlertsService.getAlertHistory(userId, limit);
      successResponse(res, { alerts: history }, 200, 'User alert history retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Dismiss an active alert
   */
  async dismissAlert(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const eventId = req.params.id;
      const dismissed = await personalizedAlertsService.dismissAlert(userId, eventId);
      successResponse(res, { dismissed }, 200, 'Alert dismissed');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Record user feedback on alert usefulness
   */
  async recordAlertFeedback(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.uid;
      const eventId = req.params.id;
      const validated = alertFeedbackSchema.parse(req.body);
      const recorded = await personalizedAlertsService.recordAlertFeedback(
        userId,
        eventId,
        validated.feedback
      );
      successResponse(res, { recorded }, 200, 'Alert usefulness feedback recorded');
    } catch (error) {
      next(error);
    }
  }
}

export const threatController = new ThreatController();
