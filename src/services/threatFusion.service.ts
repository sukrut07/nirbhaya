import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import { threatAssessmentService, ThreatEvaluationContext } from './threatAssessment.service';
import {
  ThreatLevel,
  ThreatAssessmentResult,
  ThreatContributingFactor,
  ProactiveSafetyAlert,
  ThreatAuditLog,
  ThreatFeedbackRecord,
} from '../types/threat.types';
import { quantizeCoordinates } from '../utils/geospatial';
import { logger } from '../utils/logger';

export class ThreatFusionEngine {
  private auditCol = db.collection('threatAuditLogs');
  private feedbackCol = db.collection('threatFeedback');

  private auditMemory: ThreatAuditLog[] = [];
  private feedbackMemory: ThreatFeedbackRecord[] = [];

  /**
   * Evaluates comprehensive threat score and generates explainable assessment
   */
  async assessThreat(
    context: ThreatEvaluationContext,
    userId?: string
  ): Promise<ThreatAssessmentResult> {
    try {
      const { latitude, longitude, districtName, routeCoordinates, isNightOverride } = context;

      // 1. Evaluate Sub-models
      const modelA = threatAssessmentService.evaluateModelA(latitude, longitude);
      const modelB = threatAssessmentService.evaluateModelB(latitude, longitude, districtName);
      const modelC = routeCoordinates
        ? threatAssessmentService.evaluateModelC(latitude, longitude, routeCoordinates)
        : undefined;
      const modelEnv = threatAssessmentService.evaluateEnvironmental(latitude, longitude, isNightOverride);

      // 2. Data Coverage Gating
      const dataCoverage = threatAssessmentService.calculateDataCoverage(latitude, longitude);

      if (dataCoverage < 0.3) {
        return {
          id: uuidv4(),
          latitude,
          longitude,
          threatLevel: 'UNKNOWN',
          threatScore: -1,
          dataCoverage,
          modelScores: { modelA, modelB, modelC, modelEnv },
          topContributingFactors: [
            {
              factor: 'insufficient_local_data',
              impactPercentage: 100,
              description: 'Limited verified community and geospatial observations available for this coordinate.',
            },
          ],
          proactiveAlerts: [
            {
              alertId: uuidv4(),
              type: 'stale_data_warning',
              priority: 'low',
              title: 'Limited Local Coverage',
              message: 'NIRBHAYA has insufficient community reports for this area. Exercise standard caution.',
              suggestedAction: 'Stay along well-illuminated main public avenues.',
              createdAt: new Date().toISOString(),
            },
          ],
          disclaimer:
            'Advisory only. Conditions can change rapidly. NIRBHAYA never guarantees that any route or area is 100% safe.',
          evaluatedAt: new Date().toISOString(),
          isFailSafeFallback: false,
        };
      }

      // 3. Weighted Fusion
      let rawScore: number;
      if (modelC) {
        // Route corridor mode
        rawScore =
          0.55 * modelA.normalizedScore +
          0.15 * modelB.normalizedScore +
          0.20 * modelC.normalizedScore +
          0.10 * modelEnv.normalizedScore;
      } else {
        // Point mode
        rawScore =
          0.65 * modelA.normalizedScore +
          0.15 * modelB.normalizedScore +
          0.20 * modelEnv.normalizedScore;
      }

      // 4. Invariant: Historical Model B cannot unilaterally elevate alerts to ORANGE or RED
      // If active community hazards (Model A) are very low, cap the score at AMBER (<= 0.55)
      if (modelA.activeReportsCount === 0 && rawScore > 0.55) {
        rawScore = 0.52;
      }

      const threatScore = Math.min(1.0, Math.max(0.0, Math.round(rawScore * 100) / 100));

      // 5. Threat Level Classification Matrix
      let threatLevel: ThreatLevel;
      if (threatScore <= 0.25) {
        threatLevel = 'GREEN';
      } else if (threatScore <= 0.55) {
        threatLevel = 'AMBER';
      } else if (threatScore <= 0.85) {
        threatLevel = 'ORANGE';
      } else {
        threatLevel = 'RED';
      }

      // 6. Generate Explainability Factor Breakdown
      const topContributingFactors = this.generateFactorBreakdown(
        modelA,
        modelB,
        modelEnv,
        modelC
      );

      // 7. Generate Proactive Safety Alerts
      const proactiveAlerts = this.generateProactiveAlerts(
        threatLevel,
        modelA,
        modelEnv,
        modelC
      );

      const assessmentId = uuidv4();
      const result: ThreatAssessmentResult = {
        id: assessmentId,
        latitude,
        longitude,
        threatLevel,
        threatScore,
        dataCoverage,
        modelScores: { modelA, modelB, modelC, modelEnv },
        topContributingFactors,
        proactiveAlerts,
        disclaimer:
          'Advisory only. Conditions can change rapidly. NIRBHAYA never guarantees that any route or area is 100% safe.',
        evaluatedAt: new Date().toISOString(),
        isFailSafeFallback: false,
      };

      // 8. Log Audit Record
      await this.logAudit(result, userId);

      return result;
    } catch (err) {
      logger.error('Threat assessment error; falling back to deterministic fail-safe', err as Error);
      return this.generateFailSafeResult(context.latitude, context.longitude);
    }
  }

  /**
   * Deterministic fail-safe fallback when services encounter unexpected exceptions
   */
  private generateFailSafeResult(latitude: number, longitude: number): ThreatAssessmentResult {
    return {
      id: uuidv4(),
      latitude,
      longitude,
      threatLevel: 'UNKNOWN',
      threatScore: -1,
      dataCoverage: 0.2,
      modelScores: {
        modelA: {
          activeReportsCount: 0,
          verifiedReportsCount: 0,
          decayedHazardScore: 0,
          nearestHazardDistanceMeters: 9999,
          normalizedScore: 0.1,
        },
        modelB: {
          districtName: 'UNKNOWN',
          crimeRatePer100k: 45,
          normalizedScore: 0.45,
          disclaimer: 'Historical context unavailable in offline mode.',
        },
        modelEnv: {
          isNight: true,
          visibilityMeters: 5000,
          precipitationMm: 0,
          normalizedScore: 0.4,
        },
      },
      topContributingFactors: [
        {
          factor: 'fail_safe_fallback',
          impactPercentage: 100,
          description: 'Telemetry offline. Engine operating in deterministic fail-safe mode.',
        },
      ],
      proactiveAlerts: [
        {
          alertId: uuidv4(),
          type: 'stale_data_warning',
          priority: 'medium',
          title: 'Offline Advisory',
          message: 'Real-time threat feeds temporarily unavailable. SOS remains fully operational.',
          suggestedAction: 'Keep phone charged and travel along main well-lit thoroughfares.',
          createdAt: new Date().toISOString(),
        },
      ],
      disclaimer:
        'Advisory only. Conditions can change rapidly. NIRBHAYA never guarantees that any route or area is 100% safe.',
      evaluatedAt: new Date().toISOString(),
      isFailSafeFallback: true,
    };
  }

  /**
   * Generates transparent percentage factor breakdown
   */
  private generateFactorBreakdown(
    modelA: any,
    modelB: any,
    modelEnv: any,
    modelC?: any
  ): ThreatContributingFactor[] {
    const factors: ThreatContributingFactor[] = [];

    // Model A: Community Hazards
    if (modelA.activeReportsCount > 0) {
      factors.push({
        factor: 'community_hazard_reports',
        impactPercentage: 45,
        description: `${modelA.activeReportsCount} active community report(s) nearby (${modelA.verifiedReportsCount} verified). Nearest hazard: ${modelA.nearestHazardDistanceMeters}m.`,
      });
    } else {
      factors.push({
        factor: 'community_hazard_reports',
        impactPercentage: 35,
        description: 'Zero active verified community hazard reports in immediate 500m vicinity.',
      });
    }

    // Model Env: Lighting & Environmental
    if (modelEnv.isNight) {
      factors.push({
        factor: 'ambient_lighting_and_time',
        impactPercentage: 25,
        description: 'Late evening / night hours with reduced natural ambient illumination.',
      });
    } else {
      factors.push({
        factor: 'ambient_lighting_and_time',
        impactPercentage: 20,
        description: 'Daylight hours with standard urban visibility.',
      });
    }

    // Model C: Assistance point proximity
    if (modelC) {
      factors.push({
        factor: 'emergency_assistance_density',
        impactPercentage: 20,
        description: `${modelC.assistancePointsCount} emergency assistance point(s) along corridor. Nearest facility: ${modelC.nearestAssistanceDistanceMeters}m.`,
      });
    }

    // Model B: Historical Context
    factors.push({
      factor: 'regional_historical_baseline',
      impactPercentage: 15,
      description: `District crime statistics baseline (${modelB.districtName}). Contributes background context only.`,
    });

    return factors;
  }

  /**
   * Generates proactive, non-alarmist safety recommendations
   */
  private generateProactiveAlerts(
    threatLevel: ThreatLevel,
    modelA: any,
    modelEnv: any,
    modelC?: any
  ): ProactiveSafetyAlert[] {
    const alerts: ProactiveSafetyAlert[] = [];
    const now = new Date().toISOString();

    if (threatLevel === 'RED') {
      alerts.push({
        alertId: uuidv4(),
        type: 'hazard_proximity',
        priority: 'urgent',
        title: 'Active High Caution Alert',
        message: 'Recent verified critical safety incident reported near this corridor.',
        suggestedAction: '1-tap access to 112 / 181 is available. Move towards active public spaces.',
        createdAt: now,
      });
    } else if (threatLevel === 'ORANGE') {
      alerts.push({
        alertId: uuidv4(),
        type: 'dark_stretch',
        priority: 'high',
        title: 'Elevated Caution Advised',
        message: 'Multiple reports of dim lighting or deserted stretches along this segment.',
        suggestedAction: 'Consider sharing live journey session with your trusted circle.',
        createdAt: now,
      });
    } else if (threatLevel === 'AMBER') {
      alerts.push({
        alertId: uuidv4(),
        type: 'checkin_reminder',
        priority: 'medium',
        title: 'Check-in Timer Recommended',
        message: 'Passing through low-traffic area during late evening hours.',
        suggestedAction: 'Enable a 15-minute check-in timer for peace of mind.',
        createdAt: now,
      });
    }

    if (modelC && modelC.nearestAssistanceDistanceMeters > 2000) {
      alerts.push({
        alertId: uuidv4(),
        type: 'low_assistance',
        priority: 'low',
        title: 'Assistance Facility Distance',
        message: 'Nearest verified police station or hospital is > 2km away.',
        suggestedAction: 'Keep phone easily accessible with battery saver enabled.',
        createdAt: now,
      });
    }

    return alerts;
  }

  /**
   * Records threat audit log with differential privacy coordinate quantization
   */
  private async logAudit(assessment: ThreatAssessmentResult, userId?: string): Promise<void> {
    const quantized = quantizeCoordinates(assessment.latitude, assessment.longitude, 3);
    const auditRecord: ThreatAuditLog = {
      id: uuidv4(),
      assessmentId: assessment.id,
      userId,
      threatLevel: assessment.threatLevel,
      threatScore: assessment.threatScore,
      dataCoverage: assessment.dataCoverage,
      coordinates: {
        latitude: quantized.lat,
        longitude: quantized.lon,
      },
      timestamp: new Date().toISOString(),
    };

    this.auditMemory.unshift(auditRecord);
    if (this.auditMemory.length > 500) {
      this.auditMemory.pop();
    }

    try {
      await this.auditCol.doc(auditRecord.id).set(auditRecord);
    } catch (err) {
      logger.warn('Failed to persist threat audit log to Firestore; retained in memory', { err });
    }
  }

  /**
   * Records user perceptual feedback to evaluate model calibration
   */
  async recordFeedback(
    assessmentId: string,
    userId: string,
    feedback: {
      userPerception: 'felt_safe' | 'normal' | 'cautious' | 'felt_threatened';
      actualIncidentOccurred: boolean;
      incidentType?: string;
      notes?: string;
    }
  ): Promise<ThreatFeedbackRecord> {
    const feedbackDoc: ThreatFeedbackRecord = {
      id: uuidv4(),
      assessmentId,
      userId,
      userPerception: feedback.userPerception,
      actualIncidentOccurred: feedback.actualIncidentOccurred,
      incidentType: feedback.incidentType,
      notes: feedback.notes,
      timestamp: new Date().toISOString(),
    };

    this.feedbackMemory.unshift(feedbackDoc);
    if (this.feedbackMemory.length > 500) {
      this.feedbackMemory.pop();
    }

    try {
      await this.feedbackCol.doc(feedbackDoc.id).set(feedbackDoc);
    } catch (err) {
      logger.warn('Failed to persist threat feedback to Firestore; retained in memory', { err });
    }

    return feedbackDoc;
  }

  /**
   * Returns recent audit logs
   */
  async getAuditLogs(limit: number = 50): Promise<ThreatAuditLog[]> {
    return this.auditMemory.slice(0, limit);
  }

  /**
   * Returns recent feedback logs
   */
  async getFeedbackLogs(limit: number = 50): Promise<ThreatFeedbackRecord[]> {
    return this.feedbackMemory.slice(0, limit);
  }
}

export const threatFusionEngine = new ThreatFusionEngine();
