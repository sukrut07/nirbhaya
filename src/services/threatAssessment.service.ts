import { datasetIngestionService } from './datasetIngestion.service';
import {
  ModelAScores,
  ModelBScores,
  ModelCScores,
  ModelEnvScores,
} from '../types/threat.types';
import { calculateHaversineDistance, isPointNearPolyline } from '../utils/geospatial';

export interface ThreatEvaluationContext {
  latitude: number;
  longitude: number;
  districtName?: string;
  routeCoordinates?: Array<{ latitude: number; longitude: number }>;
  isNightOverride?: boolean;
}

export class ThreatAssessmentService {
  /**
   * Evaluates Model A: Hyper-local Infrastructure & Community Hazard Threat
   */
  evaluateModelA(latitude: number, longitude: number, radiusMeters: number = 500): ModelAScores {
    const nearbyHazards = datasetIngestionService.getNearbyHazards(latitude, longitude, radiusMeters);

    if (nearbyHazards.length === 0) {
      return {
        activeReportsCount: 0,
        verifiedReportsCount: 0,
        decayedHazardScore: 0.0,
        nearestHazardDistanceMeters: 9999,
        normalizedScore: 0.05, // Baseline ambient urban score
      };
    }

    const severityMap: Record<string, number> = {
      harassment_hotspot: 1.0,
      dark_stretch: 0.85,
      deserted_underpass: 0.8,
      broken_streetlight: 0.7,
      broken_footpath: 0.45,
      inaccessible_transit: 0.4,
      other: 0.3,
    };

    let totalWeightedScore = 0;
    let verifiedCount = 0;
    let minDistance = 9999;

    for (const h of nearbyHazards) {
      const dist = calculateHaversineDistance(latitude, longitude, h.latitude, h.longitude);
      if (dist < minDistance) minDistance = dist;

      // Severity weight
      const baseSeverity = severityMap[h.issueType] || 0.35;

      // Civic status discount (resolved issues are discounted by 85%)
      let civicFactor = 1.0;
      if (h.civicStatus === 'resolved') {
        civicFactor = 0.15;
      } else if (h.civicStatus === 'in_progress') {
        civicFactor = 0.7;
      }

      // Distance decay (hazards further away have lower impact)
      const distanceFactor = Math.max(0.1, 1 - dist / radiusMeters);

      // Verification factor (higher upvotes = higher confidence)
      if (h.verificationRatio >= 0.5) {
        verifiedCount++;
      }
      const verificationWeight = 0.4 + 0.6 * h.verificationRatio;

      const incidentScore =
        baseSeverity * civicFactor * distanceFactor * verificationWeight * h.timeDecayWeight;

      totalWeightedScore += incidentScore;
    }

    // Sigmoid compression to normalize score between 0.0 and 1.0
    const normalized = Math.min(1.0, Math.round((1 / (1 + Math.exp(-2.5 * (totalWeightedScore - 0.5)))) * 100) / 100);

    return {
      activeReportsCount: nearbyHazards.length,
      verifiedReportsCount: verifiedCount,
      decayedHazardScore: Math.round(totalWeightedScore * 100) / 100,
      nearestHazardDistanceMeters: Math.round(minDistance),
      normalizedScore: Math.max(0.05, normalized),
    };
  }

  /**
   * Evaluates Model B: Historical Regional Crime Context (NCRB)
   * Note: Contribution strictly capped at 15% in threat fusion.
   * Can never unilaterally elevate an alert to ORANGE or RED.
   */
  evaluateModelB(latitude: number, longitude: number, districtName?: string): ModelBScores {
    const ncrb = datasetIngestionService.getDistrictCrimeContext(districtName, latitude, longitude);
    const rate = ncrb.crime_rate_per_100k || 45.0;

    // Normalize rate: standard urban rate is ~40/100k, high rate is ~80+/100k
    const normalizedScore = Math.min(1.0, Math.max(0.1, Math.round((rate / 100.0) * 100) / 100));

    return {
      districtName: ncrb.district,
      crimeRatePer100k: rate,
      normalizedScore,
      disclaimer: 'District-wide historical records do not represent current block-level safety.',
    };
  }

  /**
   * Evaluates Model C: Route & Pedestrian Corridor Context
   */
  evaluateModelC(
    latitude: number,
    longitude: number,
    routeCoordinates?: Array<{ latitude: number; longitude: number }>
  ): ModelCScores {
    const amenities = datasetIngestionService.getNearbyAmenities(latitude, longitude, 1500);

    let assistancePointsCount = 0;
    let minAssistanceDistance = 9999;

    for (const a of amenities) {
      const isAssistance =
        a.amenity === 'police' ||
        a.amenity === 'hospital' ||
        a.amenity === 'pharmacy' ||
        a.amenity === 'social_facility';

      if (isAssistance) {
        assistancePointsCount++;
        const dist = calculateHaversineDistance(latitude, longitude, a.latitude, a.longitude);
        if (dist < minAssistanceDistance) minAssistanceDistance = dist;
      }
    }

    // If route coordinates are provided, analyze corridor buffer
    let unmappedRatio = 0.05;
    let totalLengthMeters = 500;

    if (routeCoordinates && routeCoordinates.length > 1) {
      totalLengthMeters = 0;
      for (let i = 0; i < routeCoordinates.length - 1; i++) {
        totalLengthMeters += calculateHaversineDistance(
          routeCoordinates[i].latitude,
          routeCoordinates[i].longitude,
          routeCoordinates[i + 1].latitude,
          routeCoordinates[i + 1].longitude
        );
      }

      // Check how many points along route have nearby assistance or lighting
      let coveredPoints = 0;
      for (const pt of routeCoordinates) {
        const nearby = datasetIngestionService.getNearbyAmenities(pt.latitude, pt.longitude, 500);
        if (nearby.length > 0) coveredPoints++;
      }
      unmappedRatio = Math.max(0.0, 1.0 - coveredPoints / routeCoordinates.length);
    }

    // Hazard score is inversely proportional to assistance point proximity
    let assistanceHazardScore = 0.2;
    if (minAssistanceDistance > 2500) {
      assistanceHazardScore = 0.85;
    } else if (minAssistanceDistance > 1200) {
      assistanceHazardScore = 0.55;
    } else if (minAssistanceDistance <= 600) {
      assistanceHazardScore = 0.15;
    }

    const normalizedScore = Math.min(
      1.0,
      Math.round((0.65 * assistanceHazardScore + 0.35 * unmappedRatio) * 100) / 100
    );

    return {
      routeLengthMeters: Math.round(totalLengthMeters),
      assistancePointsCount,
      nearestAssistanceDistanceMeters: Math.round(minAssistanceDistance),
      unmappedRatio: Math.round(unmappedRatio * 100) / 100,
      normalizedScore,
    };
  }

  /**
   * Evaluates Atmospheric & Environmental Context
   */
  evaluateEnvironmental(latitude: number, longitude: number, isNightOverride?: boolean): ModelEnvScores {
    const envData = datasetIngestionService.getEnvironmentalContext(latitude, longitude);
    const isNight = isNightOverride !== undefined ? isNightOverride : envData.isNight;

    // Environmental risk factors: night travel + precipitation + low visibility
    const nightFactor = isNight ? 0.65 : 0.1;
    const precipFactor = envData.precipitation > 20 ? 0.8 : envData.precipitation > 5 ? 0.4 : 0.0;
    const visibilityFactor = envData.visibilityMeters < 2000 ? 0.7 : envData.visibilityMeters < 5000 ? 0.3 : 0.0;

    const normalizedScore = Math.min(
      1.0,
      Math.round((0.6 * nightFactor + 0.2 * precipFactor + 0.2 * visibilityFactor) * 100) / 100
    );

    return {
      isNight,
      visibilityMeters: envData.visibilityMeters,
      precipitationMm: envData.precipitation,
      normalizedScore,
    };
  }

  /**
   * Calculates localized data coverage ratio
   */
  calculateDataCoverage(latitude: number, longitude: number): number {
    const hazards = datasetIngestionService.getNearbyHazards(latitude, longitude, 1500);
    const amenities = datasetIngestionService.getNearbyAmenities(latitude, longitude, 1500);

    let score = 0.3; // Base geographic coverage in indexed metro zones
    if (amenities.length > 0) score += 0.35;
    if (amenities.length >= 3) score += 0.15;
    if (hazards.length > 0) score += 0.2;

    return Math.min(1.0, Math.round(score * 100) / 100);
  }
}

export const threatAssessmentService = new ThreatAssessmentService();
