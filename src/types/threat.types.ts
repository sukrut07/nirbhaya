import { Timestamp } from 'firebase-admin/firestore';

export type ThreatLevel = 'GREEN' | 'AMBER' | 'ORANGE' | 'RED' | 'UNKNOWN';

export interface ThreatContributingFactor {
  factor: string;
  impactPercentage: number;
  description: string;
}

export interface ProactiveSafetyAlert {
  alertId: string;
  type: 'dark_stretch' | 'hazard_proximity' | 'low_assistance' | 'weather_impact' | 'stale_data_warning' | 'checkin_reminder';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  title: string;
  message: string;
  suggestedAction: string;
  createdAt: string;
}

export interface ModelAScores {
  activeReportsCount: number;
  verifiedReportsCount: number;
  decayedHazardScore: number;
  nearestHazardDistanceMeters: number;
  normalizedScore: number; // 0.0 - 1.0
}

export interface ModelBScores {
  districtName: string;
  crimeRatePer100k: number;
  normalizedScore: number; // 0.0 - 1.0 (capped max 0.15 contribution)
  disclaimer: string;
}

export interface ModelCScores {
  routeLengthMeters: number;
  assistancePointsCount: number;
  nearestAssistanceDistanceMeters: number;
  unmappedRatio: number;
  normalizedScore: number; // 0.0 - 1.0
}

export interface ModelEnvScores {
  isNight: boolean;
  visibilityMeters: number;
  precipitationMm: number;
  normalizedScore: number; // 0.0 - 1.0
}

export interface ThreatAssessmentResult {
  id: string;
  latitude: number;
  longitude: number;
  threatLevel: ThreatLevel;
  threatScore: number; // 0.0 - 1.0 (or -1 for UNKNOWN)
  dataCoverage: number; // 0.0 - 1.0
  modelScores: {
    modelA: ModelAScores;
    modelB: ModelBScores;
    modelC?: ModelCScores;
    modelEnv: ModelEnvScores;
  };
  topContributingFactors: ThreatContributingFactor[];
  proactiveAlerts: ProactiveSafetyAlert[];
  disclaimer: string;
  evaluatedAt: string;
  isFailSafeFallback: boolean;
}

export interface RouteRiskAssessment {
  routeId: string;
  summary: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  threatLevel: ThreatLevel;
  threatScore: number;
  dataCoverage: number;
  assistancePointsEnRoute: number;
  unmappedSegmentRatio: number;
  hazardSegmentsCount: number;
  warnings: string[];
  recommendationRank: number;
  disclaimer: string;
}

export interface NCRBRecord {
  state_ut: string;
  district: string;
  year: number;
  assault_on_women_outrage_modesty: number;
  insult_to_modesty_of_women: number;
  kidnapping_abduction: number;
  cruelty_by_husband: number;
  rape_cases: number;
  population_estimate?: number;
  crime_rate_per_100k?: number;
}

export interface OSMAmenityRecord {
  osmId: string;
  type: 'node' | 'way' | 'relation';
  amenity?: string; // 'police' | 'hospital' | 'pharmacy' | 'social_facility'
  highway?: string; // 'street_lamp' | 'footway' | 'pedestrian' | 'bus_stop'
  lit?: string; // 'yes' | 'no' | '24/7' | 'unlit'
  sidewalk?: string; // 'both' | 'left' | 'right' | 'none'
  name?: string;
  latitude: number;
  longitude: number;
  geohash: string;
}

export interface IngestedHazardFeature {
  reportId: string;
  issueType: string;
  latitude: number;
  longitude: number;
  geohash: string;
  verificationRatio: number;
  timeDecayWeight: number;
  civicStatus: string;
  createdAt: string;
}

export interface QuarantineRecord {
  id: string;
  sourceDataset: 'ncrb' | 'osm' | 'nirbhaya_hazard' | 'environmental' | 'unknown';
  rawRecord: unknown;
  reasons: string[];
  quarantinedAt: string;
}

export interface IngestionLogRecord {
  id: string;
  sourceDataset: string;
  recordsProcessed: number;
  recordsValid: number;
  recordsQuarantined: number;
  durationMs: number;
  timestamp: string;
}

export interface ThreatAuditLog {
  id: string;
  assessmentId: string;
  userId?: string;
  threatLevel: ThreatLevel;
  threatScore: number;
  dataCoverage: number;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timestamp: string;
}

export interface ThreatFeedbackRecord {
  id: string;
  assessmentId: string;
  userId: string;
  userPerception: 'felt_safe' | 'normal' | 'cautious' | 'felt_threatened';
  actualIncidentOccurred: boolean;
  incidentType?: string;
  notes?: string;
  timestamp: string;
}

export interface BenchmarkMetrics {
  modelName: string;
  precision: number;
  recall: number;
  f1: number;
  falseAlarmRate: number; // FPR
  missedThreatRate: number; // FNR
  brierScore: number;
  ece: number; // Expected Calibration Error
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  totalSamples: number;
}
