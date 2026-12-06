import { Timestamp } from 'firebase-admin/firestore';

export type UserRole = 'user' | 'moderator' | 'civic_agent' | 'admin';
export type AccountStatus = 'active' | 'suspended' | 'deleted';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'institutional_verified';
export type SupportedLanguage = 'en' | 'hi' | 'mr';

export type PrivacyPreset =
  | 'friends_first'
  | 'family_emergency_only'
  | 'private_outing'
  | 'party_mode'
  | 'travel_mode'
  | 'campus_mode'
  | 'custom_mode';

export interface PrivacySettings {
  activePreset: PrivacyPreset;
  allowLocationSharingWithCircles: string[]; // Circle IDs
  allowActivityStatus: boolean;
  allowPublicAnonymousPosts: boolean;
  maskContactInfoInCommunity: boolean;
  autoEscalationDelayMinutes: number; // e.g. 5 mins after missed checkin
  emergencySeverityThreshold: 'low' | 'medium' | 'high' | 'critical';
  requireExplicitConsentForTracking: boolean;
}

export interface NotificationPreferences {
  fcmTokens: string[];
  pushEnabled: boolean;
  smsEnabled: boolean;
  voiceEnabled: boolean;
  channels: {
    emergencyAlerts: boolean;
    safetyCheckins: boolean;
    directMessages: boolean;
    communityActivity: boolean;
    civicUpdates: boolean;
  };
  quietHours?: {
    enabled: boolean;
    startHour: number; // 0-23
    endHour: number;   // 0-23
  };
}

export interface UserProfile {
  userId: string;
  fullName: string;
  username: string;
  email?: string;
  phoneNumber?: string;
  profileImage?: string;
  preferredLanguage: SupportedLanguage;
  accountStatus: AccountStatus;
  verificationStatus: VerificationStatus;
  roles: UserRole[];
  karmaPoints: number;
  blockedUserIds: string[];
  privacySettings: PrivacySettings;
  notificationPreferences: NotificationPreferences;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface CreateUserProfileDto {
  fullName: string;
  username: string;
  email?: string;
  phoneNumber?: string;
  profileImage?: string;
  preferredLanguage?: SupportedLanguage;
  privacyPreset?: PrivacyPreset;
}

export interface UpdateUserProfileDto {
  fullName?: string;
  username?: string;
  profileImage?: string;
  preferredLanguage?: SupportedLanguage;
  privacySettings?: Partial<PrivacySettings>;
  notificationPreferences?: Partial<Omit<NotificationPreferences, 'channels'>> & {
    channels?: Partial<NotificationPreferences['channels']>;
  };
}
