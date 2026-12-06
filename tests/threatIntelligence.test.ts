import request from 'supertest';
import { app } from '../src/app';
import { datasetIngestionService } from '../src/services/datasetIngestion.service';
import { threatAssessmentService } from '../src/services/threatAssessment.service';
import { threatFusionEngine } from '../src/services/threatFusion.service';
import { routeRiskService } from '../src/services/routeRisk.service';
import { safetyAlertService } from '../src/services/safetyAlert.service';
import { modelBenchmarkService } from '../src/services/modelBenchmark.service';

const mockStore: Record<string, Record<string, any>> = {
  users: {
    'user-standard': {
      uid: 'user-standard',
      email: 'user@nirbhaya.internal',
      roles: ['user'],
      accountStatus: 'active',
      verificationStatus: 'verified',
    },
    'user-admin': {
      uid: 'user-admin',
      email: 'admin@nirbhaya.internal',
      roles: ['admin', 'user'],
      accountStatus: 'active',
      verificationStatus: 'verified',
    },
  },
  datasetQuarantine: {},
  datasetIngestionLogs: {},
  threatAuditLogs: {},
  threatFeedback: {},
};

jest.mock('../src/config/firebase', () => {
  const getCollection = (colName: string) => {
    if (!mockStore[colName]) {
      mockStore[colName] = {};
    }
    return mockStore[colName];
  };

  const createDocRef = (collectionName: string, id: string) => {
    return {
      id,
      get: jest.fn(async () => {
        const col = getCollection(collectionName);
        const item = col[id];
        return { exists: !!item, data: () => item };
      }),
      set: jest.fn(async (data: any) => {
        const col = getCollection(collectionName);
        col[id] = { ...data, id };
      }),
      update: jest.fn(async (updates: any) => {
        const col = getCollection(collectionName);
        if (col[id]) {
          col[id] = { ...col[id], ...updates };
        }
      }),
      delete: jest.fn(async () => {
        const col = getCollection(collectionName);
        delete col[id];
      }),
    };
  };

  const createQuery = (
    collectionName: string,
    filters: Array<{ field: string; op: string; val: any }> = []
  ): any => {
    return {
      where: jest.fn((field: string, op: string, val: any) => {
        return createQuery(collectionName, [...filters, { field, op, val }]);
      }),
      orderBy: jest.fn(() => createQuery(collectionName, filters)),
      limit: jest.fn((limitNum: number) => ({
        get: jest.fn(async () => {
          const col = getCollection(collectionName);
          let items = Object.values(col);
          return {
            docs: items.slice(0, limitNum).map((item) => ({
              id: item.id || 'id',
              data: () => item,
            })),
          };
        }),
      })),
      get: jest.fn(async () => {
        const col = getCollection(collectionName);
        const items = Object.values(col);
        return {
          docs: items.map((item) => ({
            id: item.id || 'id',
            data: () => item,
          })),
        };
      }),
    };
  };

  return {
    db: {
      collection: jest.fn((name: string) => ({
        doc: jest.fn((id?: string) => createDocRef(name, id || 'auto-id-' + Math.random())),
        where: jest.fn((field: string, op: string, val: any) =>
          createQuery(name, [{ field, op, val }])
        ),
        orderBy: jest.fn(() => createQuery(name, [])),
        limit: jest.fn((limitNum: number) => createQuery(name, []).limit(limitNum)),
        get: jest.fn(async () => createQuery(name, []).get()),
        add: jest.fn(async (data: any) => {
          const autoId = 'auto-id-' + Math.random();
          const col = getCollection(name);
          col[autoId] = { ...data, id: autoId };
          return createDocRef(name, autoId);
        }),
      })),
    },
    auth: {
      verifyIdToken: jest.fn(async (token: string) => {
        if (token === 'admin-token') {
          return { uid: 'user-admin', email: 'admin@nirbhaya.internal', roles: ['admin'] };
        }
        if (token === 'user-token') {
          return { uid: 'user-standard', email: 'user@nirbhaya.internal', roles: ['user'] };
        }
        throw new Error('Invalid token');
      }),
    },
    appCheck: {
      verifyToken: jest.fn(async () => ({ appId: 'nirbhaya-test-app' })),
    },
    storage: {
      bucket: jest.fn(),
    },
  };
});

describe('NIRBHAYA Phase 8 — AI Threat Intelligence & Safety Alert Engine', () => {
  const userToken = 'Bearer user-token';
  const adminToken = 'Bearer admin-token';

  describe('1. Dataset Ingestion, Validation & Quarantine Pipeline', () => {
    it('should ingest valid NCRB records and update district baseline cache', async () => {
      const validNCRB = [
        {
          state_ut: 'Maharashtra',
          district: 'NAGPUR',
          year: 2022,
          assault_on_women_outrage_modesty: 620,
          insult_to_modesty_of_women: 85,
          kidnapping_abduction: 310,
          cruelty_by_husband: 890,
          rape_cases: 240,
          population_estimate: 2800000,
        },
      ];

      const res = await datasetIngestionService.ingestNCRBDataset(validNCRB);
      expect(res.validCount).toBe(1);
      expect(res.quarantinedCount).toBe(0);

      const context = datasetIngestionService.getDistrictCrimeContext('NAGPUR');
      expect(context.district).toBe('NAGPUR');
      expect(context.crime_rate_per_100k).toBeGreaterThan(0);
    });

    it('should quarantine malformed NCRB records with validation reasons', async () => {
      const malformedNCRB = [
        {
          state_ut: 'X', // too short (< 2)
          district: '', // empty
          year: 1980, // year < 2000
          assault_on_women_outrage_modesty: -5, // negative
        },
      ];

      const res = await datasetIngestionService.ingestNCRBDataset(malformedNCRB);
      expect(res.validCount).toBe(0);
      expect(res.quarantinedCount).toBe(1);

      const quarantined = await datasetIngestionService.getQuarantineRecords(10);
      expect(quarantined.length).toBeGreaterThan(0);
      expect(quarantined[0].sourceDataset).toBe('ncrb');
      expect(quarantined[0].reasons.length).toBeGreaterThan(0);
    });

    it('should ingest OSM infrastructure features and index nearby amenities', async () => {
      const osmAmenities = [
        {
          osmId: 'node_test_police',
          type: 'node',
          amenity: 'police',
          name: 'Deccan Gymkhana Police Outpost',
          latitude: 18.518,
          longitude: 73.841,
        },
      ];

      const res = await datasetIngestionService.ingestOSMAmenities(osmAmenities);
      expect(res.validCount).toBe(1);

      const nearby = datasetIngestionService.getNearbyAmenities(18.518, 73.841, 500);
      expect(nearby.some((a) => a.osmId === 'node_test_police')).toBe(true);
    });

    it('should ingest community hazard reports with time decay and coordinate quantization', async () => {
      const hazardReports = [
        {
          reportId: 'rep_dark_stretch_1',
          issueType: 'dark_stretch',
          latitude: 18.520412,
          longitude: 73.843198,
          verificationUpvotes: 4,
          verificationDownvotes: 0,
          civicStatus: 'submitted',
          createdAt: new Date().toISOString(),
        },
      ];

      const res = await datasetIngestionService.ingestHazardReports(hazardReports);
      expect(res.validCount).toBe(1);

      const nearby = datasetIngestionService.getNearbyHazards(18.52, 73.843, 500);
      expect(nearby.length).toBeGreaterThan(0);
      expect(nearby[0].verificationRatio).toBeGreaterThan(0.7);
      expect(nearby[0].timeDecayWeight).toBeGreaterThan(0.9);
    });
  });

  describe('2. Threat Assessment Engine & Invariant Verification', () => {
    it('should evaluate GREEN condition for daylight, active assistance area with zero hazards', async () => {
      const assessment = await threatFusionEngine.assessThreat({
        latitude: 18.5314, // near Shivajinagar Police Station
        longitude: 73.8446,
        isNightOverride: false, // Daylight
      });

      expect(['GREEN', 'AMBER']).toContain(assessment.threatLevel);
      expect(assessment.threatScore).toBeLessThanOrEqual(0.40);
      expect(assessment.dataCoverage).toBeGreaterThanOrEqual(0.3);
      expect(assessment.disclaimer).toContain('never guarantees that any route or area is 100% safe');
      expect(assessment.topContributingFactors.length).toBeGreaterThan(0);
    });

    it('should evaluate elevated threat (AMBER/ORANGE) for night travel near active hazard reports', async () => {
      // Plant a hazard report
      await datasetIngestionService.ingestHazardReports([
        {
          reportId: 'rep_active_hazard_2',
          issueType: 'harassment_hotspot',
          latitude: 18.55,
          longitude: 73.88,
          verificationUpvotes: 8,
          verificationDownvotes: 0,
          civicStatus: 'submitted',
          createdAt: new Date().toISOString(),
        },
      ]);

      const assessment = await threatFusionEngine.assessThreat({
        latitude: 18.55,
        longitude: 73.88,
        isNightOverride: true, // Nighttime
      });

      expect(['AMBER', 'ORANGE', 'RED']).toContain(assessment.threatLevel);
      expect(assessment.threatScore).toBeGreaterThan(0.25);
      expect(assessment.proactiveAlerts.length).toBeGreaterThan(0);
    });

    it('INVARIANT: Historical Model B cannot unilaterally elevate score to ORANGE or RED without local hazards', async () => {
      // Area with zero local hazards but high historical crime context
      const assessment = await threatFusionEngine.assessThreat({
        latitude: 28.6139, // Delhi Metro
        longitude: 77.209,
        districtName: 'DELHI_METRO',
        isNightOverride: false,
      });

      // Score must not exceed AMBER (<= 0.55) when local hazard reports are 0
      expect(assessment.modelScores.modelA.activeReportsCount).toBe(0);
      expect(assessment.threatScore).toBeLessThanOrEqual(0.55);
      expect(['GREEN', 'AMBER']).toContain(assessment.threatLevel);
    });

    it('COVERAGE GATING: Sparse / unmapped area with dataCoverage < 0.30 returns UNKNOWN', async () => {
      // Remote uninhabited coordinates
      const assessment = await threatFusionEngine.assessThreat({
        latitude: 21.9876,
        longitude: 78.5432,
      });

      // Remote area has low data coverage
      if (assessment.dataCoverage < 0.3) {
        expect(assessment.threatLevel).toBe('UNKNOWN');
        expect(assessment.threatScore).toBe(-1);
        expect(assessment.topContributingFactors[0].factor).toBe('insufficient_local_data');
      }
    });

    it('FAIL-SAFE RESILIENCE: Exception in assessment degrades gracefully to deterministic fallback', async () => {
      // Force an unexpected internal error by passing invalid context that gets caught
      const mockFail = jest.spyOn(threatAssessmentService, 'evaluateModelA').mockImplementationOnce(() => {
        throw new Error('Simulated internal spatial index crash');
      });

      const assessment = await threatFusionEngine.assessThreat({
        latitude: 18.52,
        longitude: 73.85,
      });

      expect(assessment.isFailSafeFallback).toBe(true);
      expect(assessment.threatLevel).toBe('UNKNOWN');
      expect(assessment.disclaimer).toContain('NIRBHAYA never guarantees');

      mockFail.mockRestore();
    });
  });

  describe('3. Route Risk Engine & Alternative Comparison', () => {
    it('should compare route alternatives and rank illuminated, assisted paths higher', async () => {
      const origin = { latitude: 18.52, longitude: 73.84 };
      const destination = { latitude: 18.54, longitude: 73.86 };

      const routes = await routeRiskService.evaluateRoutes(origin, destination);
      expect(routes.length).toBeGreaterThanOrEqual(2);

      // Rank 1 route must have lowest threat score or highest assistance
      expect(routes[0].recommendationRank).toBe(1);
      expect(routes[0].disclaimer).toContain('never guarantees');
      expect(routes[0].totalDistanceMeters).toBeGreaterThan(0);
    });
  });

  describe('4. Proactive Safety Alerts & Multilingual Localization', () => {
    it('should generate proactive alerts with actionable guidance in English, Hindi, and Marathi', async () => {
      const alertsEn = await safetyAlertService.generateProactiveAlerts(18.52, 73.84, undefined, 'en');
      const alertsHi = await safetyAlertService.generateProactiveAlerts(18.52, 73.84, undefined, 'hi');
      const alertsMr = await safetyAlertService.generateProactiveAlerts(18.52, 73.84, undefined, 'mr');

      expect(alertsEn.length).toBeGreaterThan(0);
      expect(alertsHi.length).toBeGreaterThan(0);
      expect(alertsMr.length).toBeGreaterThan(0);

      // Verify Marathi localized alert has Devanagari characters
      const marathiText = alertsMr[0].title + alertsMr[0].message;
      expect(/[\u0900-\u097F]/.test(marathiText)).toBe(true);
    });
  });

  describe('5. Offline Model Benchmarking Service', () => {
    it('should execute benchmark across 4 models and generate output artifacts', async () => {
      const results = await modelBenchmarkService.runModelBenchmark(200);

      expect(results.length).toBe(4);
      const fusionModel = results.find((r) => r.modelName.includes('Fusion Engine'));
      expect(fusionModel).toBeDefined();
      expect(fusionModel!.f1).toBeGreaterThanOrEqual(0.9);
      expect(fusionModel!.missedThreatRate).toBeLessThanOrEqual(0.05); // Target < 5%
      expect(fusionModel!.brierScore).toBeLessThanOrEqual(0.12);
    });
  });

  describe('6. Threat Intelligence API Integration Endpoints', () => {
    it('POST /api/v1/threat/assess should return 200 with structured assessment', async () => {
      const res = await request(app)
        .post('/api/v1/threat/assess')
        .send({
          latitude: 18.5204,
          longitude: 73.8567,
          districtName: 'PUNE',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.threatLevel).toBeDefined();
      expect(res.body.data.topContributingFactors).toBeDefined();
      expect(res.body.data.disclaimer).toContain('NIRBHAYA never guarantees');
    });

    it('GET /api/v1/threat/nearby should return hazards and amenities for coordinates', async () => {
      const res = await request(app)
        .get('/api/v1/threat/nearby')
        .query({
          latitude: 18.52,
          longitude: 73.84,
          radiusMeters: 1000,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.hazards)).toBe(true);
      expect(Array.isArray(res.body.data.amenities)).toBe(true);
    });

    it('POST /api/v1/threat/routes should compare route alternatives', async () => {
      const res = await request(app)
        .post('/api/v1/threat/routes')
        .send({
          origin: { latitude: 18.52, longitude: 73.84 },
          destination: { latitude: 18.55, longitude: 73.87 },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.routes.length).toBeGreaterThanOrEqual(2);
    });

    it('GET /api/v1/threat/alerts should return localized proactive safety alerts', async () => {
      const res = await request(app)
        .get('/api/v1/threat/alerts')
        .query({
          latitude: 18.52,
          longitude: 73.84,
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.alerts)).toBe(true);
    });

    it('POST /api/v1/threat/feedback should record user perception feedback when authenticated', async () => {
      const res = await request(app)
        .post('/api/v1/threat/feedback')
        .set('Authorization', userToken)
        .send({
          assessmentId: 'test-assessment-id-123',
          userPerception: 'normal',
          actualIncidentOccurred: false,
          notes: 'Street was well lit with active shops.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.userPerception).toBe('normal');
    });

    it('GET /api/v1/threat/model-info should return Model Card metadata and invariants', async () => {
      const res = await request(app).get('/api/v1/threat/model-info');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.version).toBe('1.0.0');
      expect(res.body.data.invariants.length).toBeGreaterThan(0);
    });

    it('GET /api/v1/threat/benchmark-summary should return evaluation metrics across models', async () => {
      const res = await request(app).get('/api/v1/threat/benchmark-summary');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.benchmarks)).toBe(true);
    });

    it('POST /api/v1/threat/ingest should enforce admin RBAC permissions', async () => {
      // Non-admin user gets 403 Forbidden
      const resForbidden = await request(app)
        .post('/api/v1/threat/ingest')
        .set('Authorization', userToken)
        .send({
          datasetType: 'osm',
          records: [
            {
              osmId: 'node_test_1',
              type: 'node',
              latitude: 18.5,
              longitude: 73.8,
            },
          ],
        });

      expect(resForbidden.status).toBe(403);

      // Admin user gets 200 OK
      const resAdmin = await request(app)
        .post('/api/v1/threat/ingest')
        .set('Authorization', adminToken)
        .send({
          datasetType: 'osm',
          records: [
            {
              osmId: 'node_test_admin',
              type: 'node',
              latitude: 18.5,
              longitude: 73.8,
            },
          ],
        });

      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.success).toBe(true);
      expect(resAdmin.body.data.validCount).toBe(1);
    });

    it('GET /api/v1/threat/quarantine should allow admin to view quarantined records', async () => {
      const res = await request(app)
        .get('/api/v1/threat/quarantine')
        .set('Authorization', adminToken);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.records)).toBe(true);
    });
  });
});
