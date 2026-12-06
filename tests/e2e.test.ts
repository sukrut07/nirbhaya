import request from 'supertest';
import { app } from '../src/app';

const mockStore: Record<string, Record<string, any>> = {
  users: {},
  trustedContacts: {},
  trustedCircles: {},
  safetySessions: {},
  emergencyAlerts: {},
  locationUpdates: {},
  safetyHeartbeats: {},
  alertDeliveries: {},
  infrastructureReports: {},
  reportVerifications: {},
  privateEvidence: {},
  civicCases: {},
  civicOrganisations: {},
  auditLogs: {},
  notifications: {},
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
          for (const f of filters) {
            if (f.op === '==') {
              items = items.filter((it) => it[f.field] === f.val);
            }
          }
          const docs = items.slice(0, limitNum).map((data) => ({
            id: data.id,
            data: () => data,
          }));
          return { empty: docs.length === 0, size: docs.length, docs };
        }),
      })),
      get: jest.fn(async () => {
        const col = getCollection(collectionName);
        let items = Object.values(col);
        for (const f of filters) {
          if (f.op === '==') {
            items = items.filter((it) => it[f.field] === f.val);
          }
        }
        const docs = items.map((data) => ({
          id: data.id,
          data: () => data,
        }));
        return { empty: docs.length === 0, size: docs.length, docs };
      }),
    };
  };

  const createCollectionRef = (collectionName: string) => {
    return {
      doc: jest.fn((docId?: string) => {
        const id = docId || `doc_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        return createDocRef(collectionName, id);
      }),
      ...createQuery(collectionName),
      add: jest.fn(async (data: any) => {
        const id = `doc_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        const col = getCollection(collectionName);
        col[id] = { ...data, id };
        return { id };
      }),
    };
  };

  const mockDb = {
    collection: jest.fn((name: string) => createCollectionRef(name)),
    batch: jest.fn(() => ({
      set: (ref: any, data: any) => {
        if (ref.set) ref.set(data);
      },
      update: (ref: any, data: any) => {
        if (ref.update) ref.update(data);
      },
      delete: (ref: any) => {
        if (ref.delete) ref.delete();
      },
      commit: jest.fn(async () => {}),
    })),
    settings: jest.fn(),
  };

  const mockAuth = {
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === 'e2e-user-token') {
        return { uid: 'e2e_user_1', email: 'aarohi.e2e@nirbhaya.internal' };
      }
      if (token === 'e2e-contact-token') {
        return { uid: 'e2e_contact_user', email: 'radhika.contact@nirbhaya.internal' };
      }
      if (token === 'e2e-unauthorized-user') {
        return { uid: 'e2e_attacker_99', email: 'stranger@example.com' };
      }
      if (token === 'e2e-scheduler-admin-token') {
        return { uid: 'e2e_scheduler', roles: ['admin'] };
      }
      if (token === 'e2e-civic-token') {
        return { uid: 'e2e_officer_shinde', email: 'officer@pmc.gov.in', roles: ['civic_agent'] };
      }
      throw new Error('Invalid authentication token');
    }),
  };

  const mockMessaging = {
    sendEachForMulticast: jest.fn(async () => ({
      successCount: 1,
      failureCount: 0,
      responses: [{ success: true, messageId: 'fcm_ack_e2e_123' }],
    })),
  };

  const mockStorage = {
    bucket: jest.fn(() => ({
      file: jest.fn((path: string) => ({
        getSignedUrl: jest.fn(async () => [`https://storage.googleapis.com/signed/${path}?exp=900`]),
      })),
    })),
  };

  return {
    firebaseAdmin: {},
    db: mockDb,
    auth: mockAuth,
    storage: mockStorage,
    messaging: mockMessaging,
    appCheck: { verifyToken: jest.fn(async () => {}) },
  };
});

describe('TASK 7: NIRBHAYA COMPLETE END-TO-END WORKFLOW INTEGRATION TEST', () => {
  let createdContactId: string;
  let activeSessionId: string;
  let triggeredAlertId: string;
  let reportId: string;
  let privateEvidenceId: string;

  // Step 1 & 2: Register user and create user profile
  it('Step 1 & 2: User profile creation with language and privacy configuration', async () => {
    const res = await request(app)
      .post('/api/v1/users/profile')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        fullName: 'Aarohi Deshmukh',
        username: 'aarohi_e2e',
        preferredLanguage: 'mr',
        privacyPreset: 'friends_first',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.userId).toBe('e2e_user_1');
    expect(res.body.data.preferredLanguage).toBe('mr');
    expect(res.body.data.privacySettings.activePreset).toBe('friends_first');
  });

  // Step 3: Add trusted contacts
  it('Step 3: Add trusted emergency contact with recipient-specific permissions', async () => {
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        name: 'Radhika Deshmukh',
        phoneNumber: '+919876543210',
        relationship: 'family',
        isPrimaryEmergencyContact: true,
        canReceiveSOS: true,
        canViewLocationOnAmber: true,
        canViewLocationOnRed: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Radhika Deshmukh');
    expect(res.body.data.isPrimaryEmergencyContact).toBe(true);
    createdContactId = res.body.data.id;
  });

  // Step 4: Configure privacy preset (Friends First)
  it('Step 4: Verify and configure Friends First privacy preset', async () => {
    const res = await request(app)
      .patch('/api/v1/privacy/preferences')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        activePreset: 'friends_first',
        autoEscalationDelayMinutes: 5,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.activePreset).toBe('friends_first');
    expect(res.body.data.autoEscalationDelayMinutes).toBe(5);
  });

  // Step 5: Start safety session
  it('Step 5: Start safety journey session with scheduled check-in deadline', async () => {
    const res = await request(app)
      .post('/api/v1/safety/sessions')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        destinationName: 'Shivajinagar Bus Terminal',
        expectedDurationMinutes: 45,
        activeCircles: [],
        initialLocation: {
          latitude: 18.5314,
          longitude: 73.8446,
          accuracyMeters: 6,
          connectivity: 'cellular',
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('active');
    expect(res.body.data.sharingToken).toBeDefined();
    expect(res.body.data.scheduledCheckinDeadline).toBeDefined();
    activeSessionId = res.body.data.id;
  });

  // Step 6: Submit GPS heartbeat
  it('Step 6: Submit periodic GPS heartbeat and record device connectivity', async () => {
    const res = await request(app)
      .post(`/api/v1/safety/sessions/${activeSessionId}/heartbeat`)
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        latitude: 18.5280,
        longitude: 73.8480,
        accuracyMeters: 4,
        speedKmh: 18,
        batteryLevelPercent: 78,
        connectivity: 'cellular',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('heartbeat_received');
    expect(mockStore.safetySessions[activeSessionId].lastKnownLocation.coordinates.latitude).toBe(18.528);
  });

  // Step 7 & 8: Trigger test SOS & verify contact notifications
  it('Step 7 & 8: Trigger Emergency Red SOS and verify notification dispatch to contacts', async () => {
    const res = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        severity: 'red',
        triggerSource: 'manual_button',
        idempotencyKey: 'e2e_sos_idempotency_key_9999',
        sessionId: activeSessionId,
        notes: 'Followed near station exit',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.severity).toBe('red');
    expect(res.body.data.policeStationDispatched).toBe(false); // Invariant: No false police dispatch claim
    expect(res.body.data.officialEmergencyServicesPresented).toBe(true);
    expect(res.body.data.notifiedContacts.length).toBeGreaterThan(0);
    expect(res.body.data.notifiedContacts[0].name).toBe('Radhika Deshmukh');
    triggeredAlertId = res.body.data.id;
  });

  // Step 8b: Cancel SOS and broadcast All Clear
  it('Step 8b: Cancel Emergency SOS with reason and broadcast All Clear advisory', async () => {
    const res = await request(app)
      .post(`/api/v1/sos/${triggeredAlertId}/cancel`)
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        cancellationReason: 'Found friend at station, threat resolved safely.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');
    expect(mockStore.emergencyAlerts[triggeredAlertId].status).toBe('cancelled');
  });

  // Step 9: Simulate a missed check-in (Durable Scheduled Escalation)
  it('Step 9: Simulate missed check-in deadline and execute durable auto-escalation', async () => {
    // Manually backdate deadline to simulate missed check-in timeout
    mockStore.safetySessions[activeSessionId].scheduledCheckinDeadline = {
      toMillis: () => Date.now() - 60000, // 1 minute in the past
    };

    await request(app)
      .post('/api/v1/safety/escalate')
      .set('Authorization', 'Bearer e2e-user-token')
      .expect(403);

    const res = await request(app)
      .post('/api/v1/safety/escalate')
      .set('Authorization', 'Bearer e2e-scheduler-admin-token');

    expect(res.status).toBe(200);
    expect(res.body.data.escalatedCount).toBeGreaterThanOrEqual(1);
    expect(res.body.data.escalatedSessionIds).toContain(activeSessionId);
    expect(mockStore.safetySessions[activeSessionId].severityLevel).toBe('amber');
    expect(mockStore.safetySessions[activeSessionId].status).toBe('escalated');
  });

  // Step 10 & 11: End session and verify sharing token revocation
  it('Step 10 & 11: End safety journey and verify permanent sharing token revocation', async () => {
    const res = await request(app)
      .post(`/api/v1/safety/sessions/${activeSessionId}/end`)
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        reason: 'arrived_safely',
      });

    expect(res.status).toBe(200);
    expect(mockStore.safetySessions[activeSessionId].status).toBe('completed');
    expect(mockStore.safetySessions[activeSessionId].sharingToken).toBe('REVOKED');
  });

  // Step 12: Create infrastructure report
  it('Step 12: Create anonymous infrastructure safety report', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        issueType: 'dark_stretch',
        title: 'Completely unlit underpass near metro pillar 14',
        description: 'Dark stretch with multiple broken streetlights.',
        locationName: 'Deccan Gymkhana Underpass, Pune',
        latitude: 18.518,
        longitude: 73.842,
        isAnonymous: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.issueType).toBe('dark_stretch');
    reportId = res.body.data.id;
  });

  // Step 13: Verify civic dashboard aggregation (isolated from personal journeys)
  it('Step 13: Verify civic institutional dashboard aggregates reports with zero user tracking exposure', async () => {
    const res = await request(app)
      .get('/api/v1/civic/dashboard')
      .set('Authorization', 'Bearer e2e-civic-token');

    expect(res.status).toBe(200);
    expect(res.body.data.aggregatedMetrics.totalReports).toBeGreaterThanOrEqual(1);
    expect(res.body.data.aggregatedMetrics.byIssueType.dark_stretch).toBeDefined();
    expect(res.body.data.privacyNotice).toContain('strict institutional isolation');
  });

  // Step 14: Confirm private evidence cannot be accessed by another user
  it('Step 14: Store private evidence and confirm strict 403 Forbidden rejection for unauthorized users', async () => {
    // 1. Owner stores private evidence
    const createRes = await request(app)
      .post('/api/v1/evidence')
      .set('Authorization', 'Bearer e2e-user-token')
      .send({
        title: 'Harassment audio record on bus',
        incidentType: 'verbal_abuse',
        notesEncrypted: 'CIPHERTEXT_PRIVATE_VAULT_RECORD',
        mediaFilePaths: ['private_evidence/e2e_user_1/voice_memo.m4a'],
        incidentTimestamp: new Date().toISOString(),
        retentionDays: 365,
      });

    expect(createRes.status).toBe(201);
    privateEvidenceId = createRes.body.data.id;

    // 2. Stranger tries to access the private evidence (Must be rejected with 403 Forbidden)
    const unauthorizedRes = await request(app)
      .get(`/api/v1/evidence/${privateEvidenceId}`)
      .set('Authorization', 'Bearer e2e-unauthorized-user');

    expect(unauthorizedRes.status).toBe(403);
    expect(unauthorizedRes.body.error.code).toBe('EVIDENCE_FORBIDDEN');

    // 3. Authorized owner accesses and receives short-lived signed URL
    const ownerRes = await request(app)
      .get(`/api/v1/evidence/${privateEvidenceId}`)
      .set('Authorization', 'Bearer e2e-user-token');

    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.data.signedMediaUrls.length).toBe(1);
    expect(ownerRes.body.data.signedMediaUrls[0]).toContain('signed');
  });
});
