import 'dotenv/config';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore';

if (process.env.USE_FIREBASE_EMULATORS !== 'true' || !process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('Refusing to seed: USE_FIREBASE_EMULATORS=true and FIRESTORE_EMULATOR_HOST must be set.');
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-nirbhaya';
const app = getApps()[0] ?? initializeApp({ projectId });
const auth = getAuth(app);
const db = getFirestore(app);

async function ensureUser(email, password, displayName) {
  try {
    return await auth.getUserByEmail(email);
  } catch {
    return await auth.createUser({ email, password, displayName });
  }
}

export async function seedEmulators() {
  const commuter = await ensureUser('aarohi@nirbhaya.local', 'NirbhayaDemo!2026', 'Aarohi Deshmukh');
  const civic = await ensureUser('kiran.civic@nirbhaya.local', 'NirbhayaCivic!2026', 'Kiran Joshi');
  const now = Timestamp.now();

  await db.collection('users').doc(commuter.uid).set(
    {
      userId: commuter.uid,
      fullName: 'Aarohi Deshmukh',
      username: 'aarohi_pune',
      email: commuter.email,
      preferredLanguage: 'en',
      accountStatus: 'active',
      verificationStatus: 'verified',
      roles: ['user'],
      karmaPoints: 85,
      blockedUserIds: [],
      privacySettings: {
        activePreset: 'friends_first',
        allowLocationSharingWithCircles: ['circle-hostel-friends'],
        allowActivityStatus: true,
        allowPublicAnonymousPosts: true,
        maskContactInfoInCommunity: true,
        autoEscalationDelayMinutes: 5,
        emergencySeverityThreshold: 'medium',
        requireExplicitConsentForTracking: true,
      },
      notificationPreferences: {
        fcmTokens: [],
        pushEnabled: true,
        smsEnabled: true,
        voiceEnabled: false,
        channels: {
          emergencyAlerts: true,
          safetyCheckins: true,
          directMessages: true,
          communityActivity: true,
          civicUpdates: true,
        },
      },
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('users').doc(civic.uid).set(
    {
      userId: civic.uid,
      fullName: 'Kiran Joshi',
      username: 'kiran_pmc_west',
      email: civic.email,
      preferredLanguage: 'mr',
      accountStatus: 'active',
      verificationStatus: 'institutional_verified',
      roles: ['user', 'civic_agent', 'admin'],
      karmaPoints: 180,
      blockedUserIds: [],
      privacySettings: {
        activePreset: 'friends_first',
        allowLocationSharingWithCircles: [],
        allowActivityStatus: false,
        allowPublicAnonymousPosts: true,
        maskContactInfoInCommunity: true,
        autoEscalationDelayMinutes: 5,
        emergencySeverityThreshold: 'high',
        requireExplicitConsentForTracking: true,
      },
      notificationPreferences: {
        fcmTokens: [],
        pushEnabled: true,
        smsEnabled: true,
        voiceEnabled: false,
        channels: {
          emergencyAlerts: true,
          safetyCheckins: true,
          directMessages: true,
          communityActivity: true,
          civicUpdates: true,
        },
      },
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  // Trusted contacts & circle for Aarohi
  await db.collection('trustedContacts').doc('contact-sana').set(
    {
      id: 'contact-sana',
      userId: commuter.uid,
      name: 'Sana Kulkarni',
      phoneNumber: '+919765432109',
      relationship: 'friend',
      isPrimaryEmergencyContact: false,
      canReceiveSOS: true,
      canViewLocationOnAmber: true,
      canViewLocationOnRed: true,
      circleIds: ['circle-hostel-friends'],
      verificationState: 'verified',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('trustedContacts').doc('contact-sunita').set(
    {
      id: 'contact-sunita',
      userId: commuter.uid,
      name: 'Sunita Deshmukh',
      phoneNumber: '+919822012345',
      relationship: 'family',
      isPrimaryEmergencyContact: true,
      canReceiveSOS: true,
      canViewLocationOnAmber: false,
      canViewLocationOnRed: true,
      circleIds: ['circle-family'],
      verificationState: 'verified',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('trustedCircles').doc('circle-hostel-friends').set(
    {
      id: 'circle-hostel-friends',
      userId: commuter.uid,
      name: 'Hostel Friends',
      description: 'Evening Aqua Line commute circle',
      memberContactIds: ['contact-sana'],
      autoAlertOnAmber: true,
      autoAlertOnRed: true,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  // Communities
  const comms = [
    {
      id: 'comm-pune-metro',
      slug: 'pune-metro-commuters',
      name: 'Pune Metro Night Commuters',
      description: 'Lighting updates, feeder stops, and walking companions around Aqua & Purple lines.',
      memberCount: 142,
      postCount: 2,
    },
    {
      id: 'comm-fc-deccan',
      slug: 'fc-road-deccan-circle',
      name: 'FC Road & Deccan Circle',
      description: 'Campus commuters sharing footpath, bus shelter, and shop-hours notes.',
      memberCount: 98,
      postCount: 1,
    },
  ];
  for (const c of comms) {
    await db.collection('communities').doc(c.id).set(
      {
        ...c,
        createdBy: commuter.uid,
        moderatorUserIds: [commuter.uid],
        guidelines: ['Support peers respectfully', 'No personal contact leaks'],
        isPrivate: false,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  // Posts
  await db.collection('posts').doc('post-shivajinagar-lights').set(
    {
      id: 'post-shivajinagar-lights',
      communityId: 'comm-pune-metro',
      authorId: commuter.uid,
      isAnonymous: false,
      title: 'Shivajinagar Gate 2 to FC Road lights restored tonight',
      content: 'Walked the stretch at 21:15 IST — the two pole lamps near the bus bay are working again and pedestrian footfall is steady.',
      tags: ['shivajinagar', 'lighting'],
      upvotesCount: 14,
      downvotesCount: 0,
      score: 14,
      commentCount: 1,
      isPinned: false,
      isLocked: false,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('posts').doc('post-deccan-pod').set(
    {
      id: 'post-deccan-pod',
      communityId: 'comm-fc-deccan',
      authorId: civic.uid,
      isAnonymous: true,
      anonymousAlias: 'Verified Metro Rider',
      title: 'Looking for 21:00 Deccan -> Vanaz walking/metro pod',
      content: 'Usually catch the 21:05 train from Deccan Gymkhana station toward Kothrud. Happy to walk out with anyone heading toward Paud Road.',
      tags: ['commute-pod', 'aqua-line'],
      upvotesCount: 9,
      downvotesCount: 0,
      score: 9,
      commentCount: 0,
      isPinned: false,
      isLocked: false,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  // Events & Commute Pods
  const tomorrow = Timestamp.fromDate(new Date(Date.now() + 86_400_000));
  const tomorrowEnd = Timestamp.fromDate(new Date(Date.now() + 90_000_000));
  await db.collection('events').doc('event-deccan-walk').set(
    {
      id: 'event-deccan-walk',
      title: 'Deccan -> Garware Evening Lighting Walk Audit',
      description: 'Community walk logging footpath slabs, curb ramps, and active commercial lighting with Pune commuters.',
      organizerId: commuter.uid,
      locationName: 'Deccan Gymkhana Metro Gate 1',
      coordinates: new GeoPoint(18.5159, 73.8388),
      startTime: tomorrow,
      endTime: tomorrowEnd,
      capacity: 40,
      registeredCount: 12,
      status: 'scheduled',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('commutePods').doc('pod-aqua-evening').set(
    {
      id: 'pod-aqua-evening',
      title: 'Aqua Line 20:30 Metro Pod',
      originName: 'Shivajinagar Metro',
      destinationName: 'Vanaz / Kothrud',
      departureTime: '20:30 IST daily',
      transportMode: 'metro',
      maxMembers: 6,
      memberUserIds: [commuter.uid],
      createdBy: commuter.uid,
      notes: 'Meet inside concourse near ticket desk 2.',
      status: 'open',
      createdAt: now,
    },
    { merge: true }
  );

  // Civic org, reports & case
  await db.collection('civicOrganisations').doc('pmc-west-ward').set(
    {
      id: 'pmc-west-ward',
      name: 'PMC West Ward Engineering Cell',
      jurisdiction: 'Shivajinagar & Kothrud',
      adminUserIds: [civic.uid],
      createdAt: now,
    },
    { merge: true }
  );

  await db.collection('infrastructureReports').doc('rep-jm-lane').set(
    {
      id: 'rep-jm-lane',
      reporterUserId: commuter.uid,
      isAnonymous: true,
      issueType: 'broken_streetlight',
      title: 'Two non-operational streetlights behind JM Road lane',
      description: 'Unlit stretch of ~60m behind commercial lane after 21:00.',
      locationName: 'Shivajinagar, Pune',
      coordinates: new GeoPoint(18.5295, 73.846),
      photoUrls: [],
      verificationUpvotes: 6,
      verificationDownvotes: 0,
      moderationStatus: 'approved',
      civicStatus: 'in_progress',
      provenanceCategory: 'community_confirmed',
      civicCaseId: 'case-pmc-001',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('infrastructureReports').doc('rep-paud-underpass').set(
    {
      id: 'rep-paud-underpass',
      reporterUserId: commuter.uid,
      isAnonymous: true,
      issueType: 'broken_footpath',
      title: 'Broken paving slab near Paud Road corner',
      description: 'Stepping hazard for wheelchair and evening pedestrian commuters.',
      locationName: 'Kothrud, Pune',
      coordinates: new GeoPoint(18.5074, 73.8077),
      photoUrls: [],
      verificationUpvotes: 3,
      verificationDownvotes: 0,
      moderationStatus: 'approved',
      civicStatus: 'submitted',
      provenanceCategory: 'community_confirmed',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  await db.collection('civicCases').doc('case-pmc-001').set(
    {
      id: 'case-pmc-001',
      organisationId: 'pmc-west-ward',
      reportId: 'rep-jm-lane',
      caseNumber: 'CIVIC-402188',
      issueType: 'broken_streetlight',
      assignedOfficerName: 'Kiran Joshi',
      priority: 'high',
      status: 'investigating',
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  console.log('Seeded Firebase Auth & Firestore Emulators for Nirbhaya.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedEmulators()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
