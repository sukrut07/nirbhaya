export type SupportedLocale = 'en' | 'mr' | 'hi';

export type PrivacyPreset =
  | 'friends_first'
  | 'family_emergency_only'
  | 'private_outing'
  | 'party_mode'
  | 'travel_mode'
  | 'campus_mode'
  | 'custom_mode';

export interface UserProfile {
  userId: string;
  fullName: string;
  username: string;
  email?: string;
  phoneNumber?: string;
  preferredLanguage: SupportedLocale;
  accountStatus: 'active' | 'suspended' | 'deleted';
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'institutional_verified';
  roles: Array<'user' | 'moderator' | 'civic_agent' | 'admin'>;
  karmaPoints: number;
  blockedUserIds: string[];
  privacySettings: {
    activePreset: PrivacyPreset;
    allowLocationSharingWithCircles: string[];
    allowActivityStatus: boolean;
    allowPublicAnonymousPosts: boolean;
    maskContactInfoInCommunity: boolean;
    autoEscalationDelayMinutes: number;
    emergencySeverityThreshold: 'low' | 'medium' | 'high' | 'critical';
    requireExplicitConsentForTracking: boolean;
  };
  notificationPreferences?: {
    pushEnabled: boolean;
    smsEnabled: boolean;
    voiceEnabled: boolean;
    quietHours?: { enabled: boolean; startHour: number; endHour: number };
  };
}

export interface SystemStatus {
  api: 'verified' | 'failed';
  database: 'verified' | 'failed';
  databaseMode: string;
  authMode: string;
  prototypeStorage: string;
  geminiConfigured: boolean;
  elevenLabsConfigured: boolean;
  buildCommit: string;
  databaseError?: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp?: string;
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  description: string;
  memberCount: number;
  postCount: number;
  guidelines: string[];
  isPrivate: boolean;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorId?: string;
  authorName?: string;
  isAnonymous: boolean;
  anonymousAlias?: string;
  title: string;
  content: string;
  tags: string[];
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  commentCount: number;
  moderationStatus: 'approved' | 'flagged' | 'removed';
  createdAt: unknown;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  isAnonymous: boolean;
  anonymousAlias?: string;
  content: string;
  score: number;
  createdAt: unknown;
}

export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  locationName: string;
  coordinates?: { latitude?: number; longitude?: number; _latitude?: number; _longitude?: number };
  startTime: unknown;
  endTime: unknown;
  capacity: number;
  registeredCount: number;
  status: 'scheduled' | 'completed' | 'cancelled';
}

export interface CommutePod {
  id: string;
  title: string;
  originName: string;
  destinationName: string;
  departureTime: string;
  transportMode: 'metro' | 'walk' | 'bus' | 'cab_share';
  maxMembers: number;
  memberUserIds: string[];
  notes?: string;
  status: 'open' | 'full';
}

export interface TrustedContact {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string;
  relationship: 'family' | 'friend' | 'colleague' | 'partner' | 'other';
  isPrimaryEmergencyContact: boolean;
  canReceiveSOS: boolean;
  canViewLocationOnAmber: boolean;
  canViewLocationOnRed: boolean;
  circleIds: string[];
  verificationState: 'pending' | 'verified' | 'rejected';
}

export interface TrustedCircle {
  id: string;
  name: string;
  description?: string;
  memberContactIds: string[];
  autoAlertOnAmber: boolean;
  autoAlertOnRed: boolean;
}

export interface SafetySession {
  id: string;
  userId: string;
  destinationName?: string;
  status: 'active' | 'ended' | 'escalated';
  severityLevel: 'none' | 'amber' | 'red';
  expectedDurationMinutes: number;
  activeCircles: string[];
  expectedShutdown?: boolean;
  lastKnownLocation?: {
    coordinates?: { latitude?: number; longitude?: number; _latitude?: number; _longitude?: number };
    locationState: string;
    accuracyMeters: number;
    batteryLevelPercent?: number;
    connectivity: string;
    trackingLimitationNotice?: string;
  };
  startedAt: unknown;
  lastHeartbeatAt: unknown;
  scheduledCheckinDeadline: unknown;
}

export interface EmergencyAlert {
  id: string;
  severity: 'amber' | 'red';
  status: 'active' | 'acknowledged' | 'cancelled' | 'resolved';
  triggerSource: string;
  notes?: string;
  createdAt: unknown;
}

export interface InfrastructureReport {
  id: string;
  reporterName?: string;
  isAnonymous: boolean;
  issueType:
    | 'broken_streetlight'
    | 'dark_stretch'
    | 'harassment_hotspot'
    | 'broken_footpath'
    | 'inaccessible_transit'
    | 'deserted_underpass'
    | 'other';
  title: string;
  description: string;
  locationName: string;
  coordinates?: { latitude?: number; longitude?: number; _latitude?: number; _longitude?: number };
  verificationUpvotes: number;
  verificationDownvotes: number;
  civicStatus: 'submitted' | 'acknowledged' | 'in_progress' | 'resolved';
  provenanceCategory: string;
  createdAt: unknown;
}

export interface PrivateEvidenceItem {
  id: string;
  title: string;
  incidentType: string;
  notesEncrypted?: string;
  incidentTimestamp: unknown;
  retentionDays: number;
  createdAt: unknown;
}

export interface CivicDashboardData {
  aggregatedMetrics: {
    totalReports: number;
    byStatus: Record<string, number>;
    byIssueType: Record<string, number>;
    resolvedRatePercent: number;
  };
  recurringHotspots: Array<{
    locationName: string;
    reportCount: number;
    issueTypes: string[];
  }>;
  recentCases: Array<{
    id: string;
    caseNumber: string;
    organisationId: string;
    reportId: string;
    issueType: string;
    assignedOfficerName?: string;
    priority: string;
    status: 'assigned' | 'investigating' | 'action_taken' | 'closed';
    resolutionNotes?: string;
  }>;
  privacyNotice: string;
}

export interface RouteEvaluationResult {
  routeId: string;
  summary: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  threatLevel: 'GREEN' | 'AMBER' | 'ORANGE' | 'RED' | 'UNKNOWN';
  threatScore: number;
  dataCoverage: number;
  assistancePointsEnRoute: number;
  unmappedSegmentRatio: number;
  hazardSegmentsCount: number;
  warnings: string[];
  recommendationRank: number;
  disclaimer: string;
}

export interface NearbyResponse {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  hazards: Array<{
    reportId: string;
    issueType: string;
    quantizedLat: number;
    quantizedLon: number;
    verificationUpvotes: number;
    civicStatus: string;
  }>;
  amenities: Array<{
    osmId: string;
    amenity?: string;
    highway?: string;
    railway?: string;
    lit?: string;
    name?: string;
    latitude: number;
    longitude: number;
  }>;
}

export interface TrustSummary {
  karmaPoints: number;
  trustTier: string;
  verificationStatus: string;
  identityProviderNote: string;
  vouchesGiven: Array<{
    id: string;
    targetIdentifier: string;
    relationship: string;
    context: string;
    createdAt: unknown;
  }>;
  referrals: Array<{
    id: string;
    code: string;
    inviteeLabel?: string;
    channel: string;
    status: string;
    createdAt: unknown;
  }>;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  title?: string;
  participantUserIds: string[];
  lastMessage?: { senderId: string; text: string; timestamp: unknown };
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: unknown;
}

export type PrototypeReportCategory = 'broken_streetlight' | 'broken_footpath' | 'access_barrier' | 'transit' | 'other' | 'unknown';
export type PrototypeSegment = 'station_approach' | 'market_lane' | 'riverside_link';

export interface PrototypeDraft {
  category: PrototypeReportCategory;
  summary: string;
  observation: string | null;
  unknowns: string[];
}

export interface PrototypeSubmission extends PrototypeDraft {
  requestId: string;
  segment: PrototypeSegment;
  locale: SupportedLocale;
  retentionHours: 1 | 2;
}

export interface PrototypeWorkspaceState {
  actor: 'resident' | 'neighbour' | 'officer' | 'reviewer' | 'outsider' | 'friend' | 'parent';
  actors: Record<string, string>;
  aiAvailable: boolean;
  storage: 'memory' | 'firestore';
  expiresAt: number;
  reports: Array<{
    id: string;
    category: PrototypeReportCategory;
    segment: PrototypeSegment;
    locale: SupportedLocale;
    summary: string;
    observation: string | null;
    unknowns: string[];
    status: string;
    expiresAt: number;
    timeline: Array<{ status: string; at: number }>;
    caseTimeline?: Array<{ status: string; at: number; note?: string }>;
    actions: Array<{ action: string; noteRequired: boolean }>;
    canDelete: boolean;
  }>;
  journey: {
    status: 'active' | 'ended' | 'expired';
    lastLocationAt: number | null;
    checkInDueAt?: number;
    expectedOfflineUntil?: number | null;
    connectionLost?: boolean;
    locationEnabled?: boolean;
    shareWithFriend?: boolean;
    shareRedWithParent?: boolean;
    alerts: Array<{ level: 'yellow' | 'red'; reason?: string; recipient: 'friend' | 'parent'; at: number; acknowledged: boolean }>;
  } | null;
  analytics: {
    observed: number;
    independentlyResolved: number;
    meanTimeToAssignmentMs: number | null;
  } | null;
  privateNote: { text: string; updatedAt: number } | null;
}
