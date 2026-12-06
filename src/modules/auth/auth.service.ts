import { Timestamp } from 'firebase-admin/firestore';
import { db, auth } from '../../config/firebase';
import {
  UserProfile,
  CreateUserProfileDto,
  UpdateUserProfileDto,
  PrivacySettings,
  NotificationPreferences,
  PrivacyPreset,
} from '../../types/user.types';
import { ConflictError, NotFoundError, BadRequestError } from '../../utils/errors';
import { logger } from '../../utils/logger';

const getDefaultPrivacySettings = (preset: PrivacyPreset): PrivacySettings => {
  return {
    activePreset: preset,
    allowLocationSharingWithCircles: [],
    allowActivityStatus: true,
    allowPublicAnonymousPosts: true,
    maskContactInfoInCommunity: true,
    autoEscalationDelayMinutes: 5,
    emergencySeverityThreshold: 'medium',
    requireExplicitConsentForTracking: true,
  };
};

const getDefaultNotificationPreferences = (): NotificationPreferences => {
  return {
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
  };
};

export class AuthService {
  private usersCollection = db.collection('users');
  private auditLogsCollection = db.collection('auditLogs');

  /**
   * Create a new user profile document tied to the Firebase Auth UID
   */
  async createUserProfile(
    userId: string,
    dto: CreateUserProfileDto,
    emailFromAuth?: string,
    phoneFromAuth?: string
  ): Promise<UserProfile> {
    // 1. Check if user already exists
    const userDocRef = this.usersCollection.doc(userId);
    const existing = await userDocRef.get();
    if (existing.exists) {
      throw new ConflictError('User profile already exists', 'PROFILE_EXISTS');
    }

    // 2. Check if username is already taken (case-insensitive check)
    const usernameQuery = await this.usersCollection
      .where('username', '==', dto.username.toLowerCase())
      .limit(1)
      .get();

    if (!usernameQuery.empty) {
      throw new ConflictError('Username is already taken', 'USERNAME_TAKEN');
    }

    const now = Timestamp.now();
    const privacyPreset = dto.privacyPreset || 'friends_first';

    const userProfile: UserProfile = {
      userId,
      fullName: dto.fullName.trim(),
      username: dto.username.toLowerCase().trim(),
      email: dto.email || emailFromAuth,
      phoneNumber: dto.phoneNumber || phoneFromAuth,
      profileImage: dto.profileImage || '',
      preferredLanguage: dto.preferredLanguage || 'en',
      accountStatus: 'active',
      verificationStatus: 'unverified',
      roles: ['user'],
      karmaPoints: 10, // Welcoming karma
      blockedUserIds: [],
      privacySettings: getDefaultPrivacySettings(privacyPreset),
      notificationPreferences: getDefaultNotificationPreferences(),
      createdAt: now,
      updatedAt: now,
    };

    // 3. Atomically write profile & initial audit log
    const batch = db.batch();
    batch.set(userDocRef, userProfile);

    const auditRef = this.auditLogsCollection.doc();
    batch.set(auditRef, {
      id: auditRef.id,
      actorId: userId,
      action: 'USER_PROFILE_CREATED',
      resourceType: 'users',
      resourceId: userId,
      timestamp: now,
    });

    await batch.commit();

    logger.info(`User profile created for uid: ${userId}`);
    return userProfile;
  }

  /**
   * Retrieve current user profile
   */
  async getUserProfile(userId: string): Promise<UserProfile> {
    const userDoc = await this.usersCollection.doc(userId).get();
    if (!userDoc.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    return userDoc.data() as UserProfile;
  }

  /**
   * Update current user profile
   */
  async updateUserProfile(userId: string, dto: UpdateUserProfileDto): Promise<UserProfile> {
    const userDocRef = this.usersCollection.doc(userId);
    const existing = await userDocRef.get();
    if (!existing.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    const existingData = existing.data() as UserProfile;

    // Check username collision if username is being changed
    if (dto.username && dto.username.toLowerCase() !== existingData.username) {
      const usernameQuery = await this.usersCollection
        .where('username', '==', dto.username.toLowerCase())
        .limit(1)
        .get();

      if (!usernameQuery.empty) {
        throw new ConflictError('Username is already taken', 'USERNAME_TAKEN');
      }
    }

    const updates: Partial<UserProfile> = {
      updatedAt: Timestamp.now(),
    };

    if (dto.fullName) updates.fullName = dto.fullName.trim();
    if (dto.username) updates.username = dto.username.toLowerCase().trim();
    if (dto.profileImage !== undefined) updates.profileImage = dto.profileImage;
    if (dto.preferredLanguage) updates.preferredLanguage = dto.preferredLanguage;

    if (dto.privacySettings) {
      updates.privacySettings = {
        ...existingData.privacySettings,
        ...dto.privacySettings,
      };
    }

    if (dto.notificationPreferences) {
      updates.notificationPreferences = {
        ...existingData.notificationPreferences,
        ...dto.notificationPreferences,
        channels: {
          ...existingData.notificationPreferences.channels,
          ...(dto.notificationPreferences.channels || {}),
        },
      };
    }

    await userDocRef.update(updates);

    logger.info(`User profile updated for uid: ${userId}`);
    return (await userDocRef.get()).data() as UserProfile;
  }

  /**
   * Complete physical data erasure and account deletion workflow (48-hour SLA)
   */
  async deleteUserAccount(userId: string, reason?: string): Promise<{ jobId: string; status: string; scheduledFor: Date }> {
    const userDocRef = this.usersCollection.doc(userId);
    const existing = await userDocRef.get();
    if (!existing.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    const { dataErasureService } = await import('../../services/dataErasure.service');
    const job = await dataErasureService.requestAccountDeletion(userId, reason);

    logger.info(`Durable user data erasure job scheduled for uid: ${userId} (Job: ${job.id})`);
    return {
      jobId: job.id,
      status: job.status,
      scheduledFor: job.scheduledFor.toDate(),
    };
  }

  /**
   * Retrieves data erasure job status
   */
  async getErasureStatus(userId: string) {
    const { dataErasureService } = await import('../../services/dataErasure.service');
    return await dataErasureService.getDeletionStatus(userId);
  }

  /**
   * Block a user
   */
  async blockUser(userId: string, targetUserId: string): Promise<void> {
    if (userId === targetUserId) {
      throw new BadRequestError('Cannot block yourself', 'CANNOT_BLOCK_SELF');
    }

    const userDocRef = this.usersCollection.doc(userId);
    const existing = await userDocRef.get();
    if (!existing.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    const userData = existing.data() as UserProfile;
    const blockedList = new Set(userData.blockedUserIds || []);
    blockedList.add(targetUserId);

    await userDocRef.update({
      blockedUserIds: Array.from(blockedList),
      updatedAt: Timestamp.now(),
    });

    logger.info(`User ${userId} blocked user ${targetUserId}`);
  }

  /**
   * Report a user
   */
  async reportUser(
    reporterId: string,
    targetUserId: string,
    reason: string,
    category: string
  ): Promise<{ reportId: string }> {
    if (reporterId === targetUserId) {
      throw new BadRequestError('Cannot report yourself', 'CANNOT_REPORT_SELF');
    }

    const reportRef = db.collection('userReports').doc();
    const now = Timestamp.now();

    await reportRef.set({
      id: reportRef.id,
      reporterId,
      targetUserId,
      reason,
      category,
      status: 'pending_review',
      createdAt: now,
    });

    logger.info(`Report filed by ${reporterId} against ${targetUserId}`);
    return { reportId: reportRef.id };
  }
}

export const authService = new AuthService();
