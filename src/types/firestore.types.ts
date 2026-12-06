import { Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { UserProfile, PrivacySettings, NotificationPreferences, SupportedLanguage } from './user.types';

// ==========================================
// 1. TRUSTED CONTACTS & CIRCLES
// ==========================================
export type RelationshipType = 'family' | 'friend' | 'colleague' | 'partner' | 'other';
export type ContactVerificationState = 'pending' | 'verified' | 'rejected';

export interface TrustedContactDoc {
  id: string;
  userId: string;
  contactUserId?: string; // Optional if contact is registered NIRBHAYA user
  name: string;
  phoneNumber: string;
  email?: string;
  relationship: RelationshipType;
  isPrimaryEmergencyContact: boolean;
  canReceiveSOS: boolean;
  canViewLocationOnAmber: boolean;
  canViewLocationOnRed: boolean;
  circleIds: string[];
  verificationState: ContactVerificationState;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TrustedCircleDoc {
  id: string;
  userId: string;
  name: string; // e.g. "Family", "Hostel Friends", "Gym Buddies"
  description?: string;
  memberContactIds: string[];
  autoAlertOnAmber: boolean;
  autoAlertOnRed: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 2. COMMUNITY & SOCIAL
// ==========================================
export interface CommunityDoc {
  id: string;
  slug: string;
  name: string;
  description: string;
  bannerImage?: string;
  iconImage?: string;
  createdBy: string;
  moderatorUserIds: string[];
  memberCount: number;
  postCount: number;
  guidelines: string[];
  isPrivate: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CommunityMemberDoc {
  id: string; // `${communityId}_${userId}`
  communityId: string;
  userId: string;
  role: 'member' | 'moderator' | 'admin';
  joinedAt: Timestamp;
}

export interface PostDoc {
  id: string;
  communityId: string;
  authorId: string; // Actual userId (retained for moderation/audit)
  isAnonymous: boolean;
  anonymousAlias?: string; // e.g. "Anonymous Falcon"
  title: string;
  content: string;
  tags: string[];
  mediaUrls?: string[];
  upvotesCount: number;
  downvotesCount: number;
  score: number; // upvotes - downvotes
  commentCount: number;
  isPinned: boolean;
  isLocked: boolean;
  moderationStatus: 'approved' | 'flagged' | 'removed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CommentDoc {
  id: string;
  postId: string;
  communityId: string;
  authorId: string;
  isAnonymous: boolean;
  anonymousAlias?: string;
  parentCommentId?: string; // Nested replies
  content: string;
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  moderationStatus: 'approved' | 'flagged' | 'removed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface VoteDoc {
  id: string; // `${targetType}_${targetId}_${userId}`
  userId: string;
  targetId: string;
  targetType: 'post' | 'comment';
  voteType: 1 | -1; // 1 for upvote, -1 for downvote
  createdAt: Timestamp;
}

export interface FriendRequestDoc {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 3. MESSAGING
// ==========================================
export interface ConversationDoc {
  id: string;
  type: 'direct' | 'group';
  title?: string;
  participantUserIds: string[];
  lastMessage?: {
    senderId: string;
    text: string;
    timestamp: Timestamp;
  };
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MessageDoc {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  mediaUrl?: string;
  readByUserIds: string[];
  createdAt: Timestamp;
}

// ==========================================
// 4. EVENTS & MEETUPS
// ==========================================
export interface EventDoc {
  id: string;
  title: string;
  description: string;
  organizerId: string;
  locationName: string;
  coordinates: GeoPoint;
  startTime: Timestamp;
  endTime: Timestamp;
  capacity: number;
  registeredCount: number;
  guidelines?: string[];
  status: 'scheduled' | 'active' | 'cancelled' | 'completed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EventParticipantDoc {
  id: string; // `${eventId}_${userId}`
  eventId: string;
  userId: string;
  status: 'registered' | 'attended' | 'cancelled';
  registeredAt: Timestamp;
}

// ==========================================
// 5. SAFETY SESSIONS & ESCALATION (MODULE D & E)
// ==========================================
export type SafetySessionStatus = 'active' | 'completed' | 'cancelled' | 'escalated';
export type EmergencySeverityLevel = 'green' | 'amber' | 'red';

export type ExplicitLocationState =
  | 'CURRENT'
  | 'STALE'
  | 'UNAVAILABLE'
  | 'PERMISSION_DENIED'
  | 'BACKGROUND_RESTRICTED'
  | 'UNKNOWN';

export interface LocationSnapshot {
  coordinates?: GeoPoint;
  locationState?: ExplicitLocationState;
  accuracyMeters?: number;
  speedKmh?: number;
  headingDegrees?: number;
  batteryLevelPercent?: number;
  isDeviceCharging?: boolean;
  connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
  timestamp: Timestamp;
  isPwaClient?: boolean;
  trackingLimitationNotice?: string;
}

export interface SafetySessionDoc {
  id: string;
  userId: string;
  status: SafetySessionStatus;
  destinationName?: string;
  destinationCoordinates?: GeoPoint;
  expectedDurationMinutes: number;
  scheduledCheckinDeadline: Timestamp;
  lastHeartbeatAt: Timestamp;
  lastKnownLocation?: LocationSnapshot;
  severityLevel: EmergencySeverityLevel;
  activeCircles: string[];
  authorizedContactIds: string[];
  sharingToken: string; // Ephemeral public sharing token for authorized contacts
  startedAt: Timestamp;
  endedAt?: Timestamp;
  endedReason?: 'user_ended' | 'arrived_safely' | 'escalated_to_sos' | 'timeout';
  clientPlatform?: 'pwa' | 'native_android' | 'native_ios';
  locationState?: ExplicitLocationState;
  trackingLimitationNotice?: string;
}

export interface LocationUpdateDoc {
  id: string;
  sessionId: string;
  userId: string;
  coordinates: GeoPoint;
  locationState?: ExplicitLocationState;
  accuracyMeters: number;
  speedKmh?: number;
  headingDegrees?: number;
  batteryLevelPercent?: number;
  connectivity: string;
  timestamp: Timestamp;
}

export interface SafetyHeartbeatDoc {
  id: string;
  sessionId: string;
  userId: string;
  clientTimestamp: Timestamp;
  serverTimestamp: Timestamp;
  batteryLevel?: number;
  connectivity: string;
  locationState?: ExplicitLocationState;
  locationSnapshot?: LocationSnapshot;
}

// ==========================================
// 6. EMERGENCY SOS ENGINE
// ==========================================
export type SOSTriggerSource = 'manual_button' | 'volume_key' | 'missed_checkin_timeout' | 'fall_detected';
export type AlertStatus = 'active' | 'acknowledged' | 'cancelled' | 'resolved';

export type SOSDeliveryStatus =
  | 'REQUEST_ACCEPTED'
  | 'ALERT_PERSISTED'
  | 'NOTIFICATION_QUEUED'
  | 'PROVIDER_ACCEPTED'
  | 'DEVICE_ACKNOWLEDGED'
  | 'DELIVERY_FAILED';

export interface EmergencyAlertDoc {
  id: string;
  userId: string;
  sessionId?: string;
  severity: 'amber' | 'red';
  triggerSource: SOSTriggerSource;
  status: AlertStatus;
  idempotencyKey: string;
  lastKnownLocation?: LocationSnapshot;
  notifiedContacts: Array<{
    contactId: string;
    name: string;
    phoneNumber: string;
    channel: 'push' | 'sms' | 'voice';
    deliveryStatus: SOSDeliveryStatus;
    acknowledgedAt?: Timestamp;
    providerMessageId?: string;
    lastAttemptAt?: Timestamp;
  }>;
  officialEmergencyServicesPresented: boolean; // 112 / 181 presented to user
  policeStationDispatched: boolean; // ALWAYS FALSE unless authorized live police integration
  policeIntegrationReceiptId?: string;
  notes?: string;
  createdAt: Timestamp;
  resolvedAt?: Timestamp;
}

export interface AlertDeliveryDoc {
  id: string;
  alertId: string;
  recipientContactId: string;
  channel: 'push' | 'sms' | 'voice';
  provider: string; // e.g., 'fcm', 'twilio', 'sinch'
  providerMessageId?: string;
  deliveryStatus: SOSDeliveryStatus;
  retryCount: number;
  errorMessage?: string;
  sentAt: Timestamp;
  deliveredAt?: Timestamp;
  acknowledgedAt?: Timestamp;
}

// ==========================================
// 7. MAPS & ASSISTANCE DIRECTORY
// ==========================================
export type FacilityCategory =
  | 'police_station'
  | 'women_help_desk'
  | 'one_stop_centre'
  | 'hospital'
  | 'ngo'
  | 'legal_aid'
  | 'verified_assistance_business';

export interface AssistancePointDoc {
  id: string;
  name: string;
  category: FacilityCategory;
  coordinates: GeoPoint;
  address: string;
  city: string;
  state: string;
  pincode?: string;
  phoneNumbers: string[];
  emergencyHelpline?: string; // e.g. 112, 181
  operatingHours: string; // e.g. "24/7", "09:00 - 18:00"
  isVerified: boolean;
  verifiedBy?: string;
  lastVerifiedDate: Timestamp;
  source: string; // e.g. "Official Government Registry", "Civic Partner"
  amenities?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 8. INCIDENT & INFRASTRUCTURE REPORTING
// ==========================================
export type InfrastructureIssueType =
  | 'broken_streetlight'
  | 'dark_stretch'
  | 'harassment_hotspot'
  | 'broken_footpath'
  | 'inaccessible_transit'
  | 'deserted_underpass'
  | 'other';

export interface InfrastructureReportDoc {
  id: string;
  reporterUserId: string; // Kept internal; anonymous on public feeds
  isAnonymous: boolean;
  issueType: InfrastructureIssueType;
  title: string;
  description: string;
  locationName: string;
  coordinates: GeoPoint;
  photoUrls?: string[];
  audioUrl?: string;
  verificationUpvotes: number;
  verificationDownvotes: number;
  moderationStatus: 'pending' | 'approved' | 'rejected';
  civicStatus: 'submitted' | 'acknowledged' | 'in_progress' | 'resolved';
  civicCaseId?: string;
  duplicateOfReportId?: string;
  provenanceCategory?: 'unverified_observation' | 'community_confirmed' | 'independently_verified';
  expiryDate?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReportVerificationDoc {
  id: string; // `${reportId}_${userId}`
  reportId: string;
  userId: string;
  isConfirming: boolean; // true = upvote / confirms issue exists, false = resolved/invalid
  comment?: string;
  createdAt: Timestamp;
}

// ==========================================
// 9. PRIVATE INCIDENT EVIDENCE (MODULE I)
// ==========================================
export interface PrivateEvidenceDoc {
  id: string;
  userId: string;
  title: string;
  incidentType: string;
  notesEncrypted?: string;
  mediaFilePaths: string[]; // Firebase storage paths
  incidentTimestamp: Timestamp;
  locationSnapshot?: LocationSnapshot;
  shareableToken?: string;
  tokenExpiresAt?: Timestamp;
  retentionDays: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 10. CIVIC & INSTITUTIONAL DASHBOARD
// ==========================================
export interface CivicOrganisationDoc {
  id: string;
  name: string; // e.g. "Pune Municipal Corporation", "Mumbai Traffic Police"
  type: 'municipal_corporation' | 'police_department' | 'transport_authority' | 'ngo';
  jurisdictionCoordinates?: GeoPoint[];
  adminUserIds: string[];
  contactEmail: string;
  contactPhone: string;
  createdAt: Timestamp;
}

export interface CivicCaseDoc {
  id: string;
  organisationId: string;
  reportId: string;
  caseNumber: string;
  issueType: InfrastructureIssueType;
  assignedOfficerName?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  deadlineDate?: Timestamp;
  status: 'assigned' | 'investigating' | 'action_taken' | 'closed';
  resolutionNotes?: string;
  correctiveEvidenceUrls?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 11. AUDIT LOGS & NOTIFICATIONS
// ==========================================
export interface AuditLogDoc {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
  timestamp: Timestamp;
}

export interface NotificationDoc {
  id: string;
  recipientUserId: string;
  category:
    | 'friend_request'
    | 'community_activity'
    | 'direct_message'
    | 'event_reminder'
    | 'safety_reminder'
    | 'missed_checkin'
    | 'emergency_sos'
    | 'contact_acknowledgement'
    | 'infrastructure_update'
    | 'civic_case_update';
  title: string;
  body: string;
  dataPayload?: Record<string, string>;
  isRead: boolean;
  createdAt: Timestamp;
}

// ==========================================
// 12. USER SETTINGS
// ==========================================
export interface UserSettingsDoc {
  id: string; // userId
  userId: string;
  privacy: PrivacySettings;
  notifications: NotificationPreferences;
  preferredLanguage: SupportedLanguage;
  nightModeEnabled: boolean;
  autoEscalateMissedCheckins: boolean;
  updatedAt: Timestamp;
}

// ==========================================
// 13. CONSENT & ETHICAL GOVERNANCE
// ==========================================
export interface ConsentRecordDoc {
  id: string; // `${userId}_${consentType}`
  userId: string;
  consentType: 'pilot_participation' | 'location_sharing' | 'telemetry_analytics' | 'emergency_dispatch';
  version: string;
  hasConsented: boolean;
  ipAddress?: string;
  userAgent?: string;
  consentedAt: Timestamp;
  revokedAt?: Timestamp;
}

// ==========================================
// 14. DURABLE ACCOUNT DELETION WORKFLOW
// ==========================================
export type DeletionJobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface DeletionJobDoc {
  id: string;
  userId: string;
  status: DeletionJobStatus;
  requestedAt: Timestamp;
  scheduledFor: Timestamp;
  completedAt?: Timestamp;
  retryCount: number;
  maxRetries: number;
  purgedCollections: string[];
  purgedStorageFilesCount: number;
  errorMessage?: string;
  retainedAuditLogsOnly: boolean;
}

// ==========================================
// 15. OPERATIONAL ALERT FEEDBACK (GENUINE METRICS)
// ==========================================
export interface AlertFeedbackDoc {
  id: string;
  alertId: string;
  userId: string;
  feedbackType: 'helpful' | 'unnecessary' | 'false_alarm' | 'missed_obstacle';
  comments?: string;
  pilotAreaKey?: string;
  createdAt: Timestamp;
}

// Re-export UserProfile for full coverage
export { UserProfile, PrivacySettings, NotificationPreferences };
