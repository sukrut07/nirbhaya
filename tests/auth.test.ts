import request from 'supertest';
import defaultApp, { app, isCorsOriginAllowed } from '../src/app';

// Mock Firebase Admin Auth and Firestore for unit testing
const mockUserData: Record<string, any> = {};
const mockAuditLogs: any[] = [];
const mockUserReports: any[] = [];

jest.mock('../src/config/firebase', () => {
  const mockBatch = {
    set: jest.fn((docRef, data) => {
      docRef._data = data;
    }),
    commit: jest.fn(async () => {
      // commit changes
    }),
  };

  const createDocRef = (collectionName: string, id: string) => {
    return {
      id,
      _data: null as any,
      get: jest.fn(async () => {
        if (collectionName === 'users') {
          const user = mockUserData[id];
          return {
            exists: !!user,
            data: () => user,
          };
        }
        return { exists: false, data: () => null };
      }),
      set: jest.fn(async (data: any) => {
        if (collectionName === 'users') {
          mockUserData[id] = data;
        } else if (collectionName === 'userReports') {
          mockUserReports.push(data);
        }
      }),
      update: jest.fn(async (updates: any) => {
        if (collectionName === 'users' && mockUserData[id]) {
          mockUserData[id] = { ...mockUserData[id], ...updates };
        }
      }),
    };
  };

  const createCollectionRef = (collectionName: string) => {
    return {
      doc: jest.fn((docId?: string) => {
        const id = docId || `mock-id-${Date.now()}-${Math.random().toString(36).substring(7)}`;
        return createDocRef(collectionName, id);
      }),
      where: jest.fn((field: string, op: string, value: any) => {
        return {
          limit: jest.fn(() => ({
            get: jest.fn(async () => {
              if (collectionName === 'users' && field === 'username') {
                const found = Object.values(mockUserData).find((u) => u.username === value);
                return {
                  empty: !found,
                  docs: found ? [{ data: () => found }] : [],
                };
              }
              return { empty: true, docs: [] };
            }),
          })),
        };
      }),
      add: jest.fn(async (data: any) => {
        if (collectionName === 'auditLogs') {
          mockAuditLogs.push(data);
        }
        return { id: 'audit-log-1' };
      }),
    };
  };

  const mockDb = {
    collection: jest.fn((name: string) => createCollectionRef(name)),
    batch: jest.fn(() => ({
      set: (ref: any, data: any) => {
        if (ref.id && mockUserData) {
          mockUserData[ref.id] = data;
        }
      },
      commit: jest.fn(async () => {}),
    })),
    settings: jest.fn(),
  };

  const mockAuth = {
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === 'valid-user-token') {
        return { uid: 'user_123', email: 'aarohi@example.com' };
      }
      if (token === 'admin-token') {
        return { uid: 'admin_123', email: 'admin@nirbhaya.internal', roles: ['admin'] };
      }
      throw new Error('auth/invalid-id-token');
    }),
    updateUser: jest.fn(async () => {}),
    revokeRefreshTokens: jest.fn(async () => {}),
  };

  const mockStorage = jest.fn(() => ({}));
  const mockMessaging = jest.fn(() => ({}));
  const mockAppCheck = {
    verifyToken: jest.fn(async () => {}),
  };

  return {
    firebaseAdmin: {},
    db: mockDb,
    auth: mockAuth,
    storage: mockStorage,
    messaging: mockMessaging,
    appCheck: mockAppCheck,
  };
});

describe('Phase 1: Backend Architecture & Auth Module Tests', () => {
  beforeEach(() => {
    // Clear test in-memory storage
    for (const key of Object.keys(mockUserData)) {
      delete mockUserData[key];
    }
    mockAuditLogs.length = 0;
    mockUserReports.length = 0;
  });

  describe('GET /health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
    });

    it('reports /api/system/status without crashing when Firestore ADC is unconfigured', async () => {
      const res = await request(defaultApp).get('/api/system/status');
      expect(res.status).toBe(200);
      expect(res.body.api).toBe('verified');
      expect(['verified', 'unconfigured', 'failed']).toContain(res.body.database);
    });

    it('exports default Express app and enforces same-origin forwarded host vs unauthorized CORS', async () => {
      expect(defaultApp).toBe(app);

      const sameOriginRes = await request(app)
        .get('/health')
        .set('Origin', 'https://nirbhaya-preview.vercel.app')
        .set('X-Forwarded-Host', 'nirbhaya-preview.vercel.app');
      expect(sameOriginRes.status).toBe(200);
      expect(sameOriginRes.headers['access-control-allow-origin']).toBe('https://nirbhaya-preview.vercel.app');

      const restrictedOrigins = new Set(['http://localhost:5173']);
      expect(isCorsOriginAllowed('https://nirbhaya-preview.vercel.app', 'nirbhaya-preview.vercel.app', restrictedOrigins)).toBe(true);
      expect(isCorsOriginAllowed('https://unauthorized.example', 'nirbhaya-preview.vercel.app', restrictedOrigins)).toBe(false);
    });
  });

  describe('Authentication Middleware Guard', () => {
    it('should return 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/api/v1/users/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 when Bearer token is invalid', async () => {
      const res = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', 'Bearer invalid-token');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/users/profile', () => {
    it('should reject invalid username with special characters', async () => {
      const res = await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi@!#$',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should create user profile successfully with valid data', async () => {
      const res = await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi_d',
          preferredLanguage: 'mr',
          privacyPreset: 'friends_first',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.userId).toBe('user_123');
      expect(res.body.data.username).toBe('aarohi_d');
      expect(res.body.data.preferredLanguage).toBe('mr');
      expect(res.body.data.privacySettings.activePreset).toBe('friends_first');
    });

    it('should prevent creating duplicate profile for the same user', async () => {
      // First creation
      await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi_d',
        });

      // Second attempt
      const res = await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi_d',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('PROFILE_EXISTS');
    });
  });

  describe('GET & PATCH /api/v1/users/me', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi_d',
          preferredLanguage: 'hi',
        });
    });

    it('should retrieve existing user profile', async () => {
      const res = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-user-token');

      expect(res.status).toBe(200);
      expect(res.body.data.fullName).toBe('Aarohi Deshmukh');
      expect(res.body.data.karmaPoints).toBe(10);
    });

    it('should update profile fields and privacy presets', async () => {
      const res = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi D.',
          privacySettings: {
            activePreset: 'travel_mode',
            autoEscalationDelayMinutes: 3,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.fullName).toBe('Aarohi D.');
      expect(res.body.data.privacySettings.activePreset).toBe('travel_mode');
      expect(res.body.data.privacySettings.autoEscalationDelayMinutes).toBe(3);
    });
  });

  describe('POST /api/v1/users/block & /report', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/v1/users/profile')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          fullName: 'Aarohi Deshmukh',
          username: 'aarohi_d',
        });
    });

    it('should block another user successfully', async () => {
      const res = await request(app)
        .post('/api/v1/users/block')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          targetUserId: 'malicious_user_456',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const profile = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-user-token');
      expect(profile.body.data.blockedUserIds).toContain('malicious_user_456');
    });

    it('should file a moderation report against another user', async () => {
      const res = await request(app)
        .post('/api/v1/users/report')
        .set('Authorization', 'Bearer valid-user-token')
        .send({
          targetUserId: 'malicious_user_456',
          category: 'harassment',
          reason: 'Inappropriate language in direct messages',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reportId).toBeDefined();
    });
  });
});
