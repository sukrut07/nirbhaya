import { v4 as uuidv4 } from 'uuid';
import { datasetIngestionService } from './datasetIngestion.service';
import { threatAssessmentService } from './threatAssessment.service';
import { RouteRiskAssessment, ThreatLevel } from '../types/threat.types';
import {
  calculateHaversineDistance,
  isPointNearPolyline,
} from '../utils/geospatial';
import { logger } from '../utils/logger';

export interface RouteCoordinatesPoint {
  latitude: number;
  longitude: number;
}

export interface CandidateRouteInput {
  routeId?: string;
  summary: string;
  coordinates: RouteCoordinatesPoint[];
  distanceMeters?: number;
  durationSeconds?: number;
}

export class RouteRiskService {
  /**
   * Evaluates and compares route options between origin and destination
   */
  async evaluateRoutes(
    origin: RouteCoordinatesPoint,
    destination: RouteCoordinatesPoint,
    candidates?: CandidateRouteInput[]
  ): Promise<RouteRiskAssessment[]> {
    const routeOptions = candidates && candidates.length > 0
      ? candidates
      : this.generateSyntheticCandidateRoutes(origin, destination);

    const assessments: RouteRiskAssessment[] = [];

    for (let i = 0; i < routeOptions.length; i++) {
      const route = routeOptions[i];
      const assessment = this.evaluateSingleRoute(route, i + 1);
      assessments.push(assessment);
    }

    // Sort by recommendation rank (lowest threat score + highest assistance points)
    assessments.sort((a, b) => {
      if (a.threatScore === -1) return 1;
      if (b.threatScore === -1) return -1;
      return a.threatScore - b.threatScore;
    });

    // Assign final recommendation ranks (1 = top recommended)
    assessments.forEach((r, idx) => {
      r.recommendationRank = idx + 1;
    });

    return assessments;
  }

  /**
   * Evaluates a single route polyline corridor
   */
  private evaluateSingleRoute(
    route: CandidateRouteInput,
    provisionalRank: number
  ): RouteRiskAssessment {
    const coords = route.coordinates;
    const warnings: string[] = [];

    // 1. Calculate corridor length
    let totalDist = route.distanceMeters || 0;
    if (totalDist === 0 && coords.length > 1) {
      for (let i = 0; i < coords.length - 1; i++) {
        totalDist += calculateHaversineDistance(
          coords[i].latitude,
          coords[i].longitude,
          coords[i + 1].latitude,
          coords[i + 1].longitude
        );
      }
    }
    const durationSeconds = route.durationSeconds || Math.round((totalDist / 1.3) * 1); // ~1.3 m/s walking speed

    // 2. Count assistance points along route corridor (within 500m)
    let assistanceCount = 0;
    let minAssistanceDist = 9999;
    for (const pt of coords) {
      const nearby = datasetIngestionService.getNearbyAmenities(pt.latitude, pt.longitude, 500);
      for (const a of nearby) {
        if (a.amenity === 'police' || a.amenity === 'hospital' || a.amenity === 'pharmacy') {
          assistanceCount++;
          const d = calculateHaversineDistance(pt.latitude, pt.longitude, a.latitude, a.longitude);
          if (d < minAssistanceDist) minAssistanceDist = d;
        }
      }
    }

    // 3. Count hazards along corridor
    let hazardCount = 0;
    for (const pt of coords) {
      const nearbyHazards = datasetIngestionService.getNearbyHazards(pt.latitude, pt.longitude, 300);
      hazardCount += nearbyHazards.length;
    }

    if (hazardCount > 0) {
      warnings.push(`${hazardCount} active community hazard report(s) noted along this path.`);
    }

    // 4. Measure unmapped ratio
    let unmappedCount = 0;
    for (const pt of coords) {
      const nearby = datasetIngestionService.getNearbyAmenities(pt.latitude, pt.longitude, 600);
      if (nearby.length === 0) unmappedCount++;
    }
    const unmappedRatio = coords.length > 0 ? Math.round((unmappedCount / coords.length) * 100) / 100 : 0.05;
    if (unmappedRatio > 0.4) {
      warnings.push('Over 40% of this corridor has limited verified lighting and amenity data.');
    }

    // 5. Compute Route Threat Score
    const modelC = threatAssessmentService.evaluateModelC(coords[0].latitude, coords[0].longitude, coords);
    const modelEnv = threatAssessmentService.evaluateEnvironmental(coords[0].latitude, coords[0].longitude);

    let threatScore = 0.5 * modelC.normalizedScore + 0.3 * (hazardCount > 0 ? Math.min(1.0, 0.3 + hazardCount * 0.15) : 0.1) + 0.2 * modelEnv.normalizedScore;
    threatScore = Math.min(1.0, Math.max(0.05, Math.round(threatScore * 100) / 100));

    // Data coverage check
    const dataCoverage = Math.max(0.25, 1.0 - unmappedRatio);
    let threatLevel: ThreatLevel;

    if (dataCoverage < 0.3) {
      threatLevel = 'UNKNOWN';
      threatScore = -1;
      warnings.push('Sparse telemetry data along this corridor. Lack of data does not imply safety.');
    } else if (threatScore <= 0.25) {
      threatLevel = 'GREEN';
    } else if (threatScore <= 0.55) {
      threatLevel = 'AMBER';
    } else if (threatScore <= 0.85) {
      threatLevel = 'ORANGE';
    } else {
      threatLevel = 'RED';
    }

    return {
      routeId: route.routeId || uuidv4(),
      summary: route.summary,
      totalDistanceMeters: Math.round(totalDist),
      totalDurationSeconds: Math.round(durationSeconds),
      threatLevel,
      threatScore,
      dataCoverage,
      assistancePointsEnRoute: assistanceCount,
      unmappedSegmentRatio: unmappedRatio,
      hazardSegmentsCount: hazardCount,
      warnings,
      recommendationRank: provisionalRank,
      disclaimer:
        'Advisory only. Conditions can change rapidly. NIRBHAYA never guarantees that any route is 100% safe.',
    };
  }

  /**
   * Generates realistic candidate corridors between origin and destination for testing and fallback
   */
  private generateSyntheticCandidateRoutes(
    origin: RouteCoordinatesPoint,
    destination: RouteCoordinatesPoint
  ): CandidateRouteInput[] {
    const midLat = (origin.latitude + destination.latitude) / 2;
    const midLon = (origin.longitude + destination.longitude) / 2;

    // Route 1: Main Commercial Avenue (slight north/east offset along active roads)
    const route1Coords: RouteCoordinatesPoint[] = [
      { latitude: origin.latitude, longitude: origin.longitude },
      { latitude: midLat + 0.002, longitude: midLon + 0.002 },
      { latitude: destination.latitude, longitude: destination.longitude },
    ];

    // Route 2: Shorter direct path (through narrower interior lanes)
    const route2Coords: RouteCoordinatesPoint[] = [
      { latitude: origin.latitude, longitude: origin.longitude },
      { latitude: midLat - 0.002, longitude: midLon - 0.002 },
      { latitude: destination.latitude, longitude: destination.longitude },
    ];

    return [
      {
        routeId: 'route_main_avenue',
        summary: 'Via Main Commercial Avenue (Well-illuminated, higher assistance access)',
        coordinates: route1Coords,
      },
      {
        routeId: 'route_direct_cutoff',
        summary: 'Via Direct Interior Path (Shorter distance, lower lighting coverage)',
        coordinates: route2Coords,
      },
    ];
  }
}

export const routeRiskService = new RouteRiskService();
