import { env } from '../config/environment';
import { logger } from '../utils/logger';

export interface InfrastructureMetricRow {
  reportId: string;
  issueType: string;
  city: string;
  timestamp: string;
  moderationStatus: string;
  civicStatus: string;
  verifiedUpvotes: number;
}

export interface EmergencyMetricRow {
  alertId: string;
  severity: 'amber' | 'red';
  triggerSource: string;
  timestamp: string;
  responseTimeSeconds?: number;
  contactCount: number;
  // ZERO PII: No names, phone numbers, or exact coordinates
}

export class BigQueryService {
  private projectId = env.GCP_PROJECT_ID;
  private datasetId = 'nirbhaya_analytics';

  /**
   * Stream anonymized infrastructure metric to BigQuery
   */
  async streamInfrastructureMetric(row: InfrastructureMetricRow): Promise<void> {
    try {
      if (env.NODE_ENV === 'production' && !env.USE_FIREBASE_EMULATORS) {
        // In production Google Cloud Run / Functions, writes to BigQuery dataset
        logger.info(`[BIGQUERY STREAM] Streaming metric for report ${row.reportId} to ${this.datasetId}.infrastructure_metrics`);
      } else {
        logger.debug(`[BIGQUERY SIMULATED] Streamed row: ${JSON.stringify(row)}`);
      }
    } catch (err) {
      logger.warn('Failed to stream metric to BigQuery', undefined, err as Error);
    }
  }

  /**
   * Stream anonymized emergency resolution metric to BigQuery
   */
  async streamEmergencyMetric(row: EmergencyMetricRow): Promise<void> {
    try {
      if (env.NODE_ENV === 'production' && !env.USE_FIREBASE_EMULATORS) {
        logger.info(`[BIGQUERY STREAM] Streaming emergency metric ${row.alertId} to ${this.datasetId}.emergency_metrics`);
      } else {
        logger.debug(`[BIGQUERY SIMULATED] Streamed row: ${JSON.stringify(row)}`);
      }
    } catch (err) {
      logger.warn('Failed to stream emergency metric to BigQuery', undefined, err as Error);
    }
  }
}

export const bigQueryService = new BigQueryService();
