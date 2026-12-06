import { z } from 'zod';

export const createUserProfileSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain alphanumeric characters and underscores'),
  email: z.string().email('Invalid email address').optional(),
  phoneNumber: z.string().regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format').optional(),
  profileImage: z.string().url('Invalid profile image URL').optional(),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).default('en'),
  privacyPreset: z
    .enum([
      'friends_first',
      'family_emergency_only',
      'private_outing',
      'party_mode',
      'travel_mode',
      'campus_mode',
      'custom_mode',
    ])
    .default('friends_first'),
});

export const updateUserProfileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  profileImage: z.string().url().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).optional(),
  privacySettings: z
    .object({
      activePreset: z
        .enum([
          'friends_first',
          'family_emergency_only',
          'private_outing',
          'party_mode',
          'travel_mode',
          'campus_mode',
          'custom_mode',
        ])
        .optional(),
      allowLocationSharingWithCircles: z.array(z.string()).optional(),
      allowActivityStatus: z.boolean().optional(),
      allowPublicAnonymousPosts: z.boolean().optional(),
      maskContactInfoInCommunity: z.boolean().optional(),
      autoEscalationDelayMinutes: z.number().min(1).max(60).optional(),
      emergencySeverityThreshold: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      requireExplicitConsentForTracking: z.boolean().optional(),
    })
    .optional(),
  notificationPreferences: z
    .object({
      pushEnabled: z.boolean().optional(),
      smsEnabled: z.boolean().optional(),
      voiceEnabled: z.boolean().optional(),
      channels: z
        .object({
          emergencyAlerts: z.boolean().optional(),
          safetyCheckins: z.boolean().optional(),
          directMessages: z.boolean().optional(),
          communityActivity: z.boolean().optional(),
          civicUpdates: z.boolean().optional(),
        })
        .optional(),
      quietHours: z
        .object({
          enabled: z.boolean(),
          startHour: z.number().min(0).max(23),
          endHour: z.number().min(0).max(23),
        })
        .optional(),
    })
    .optional(),
});

export const blockUserSchema = z.object({
  targetUserId: z.string().min(1, 'Target user ID is required'),
});

export const reportUserSchema = z.object({
  targetUserId: z.string().min(1, 'Target user ID is required'),
  reason: z.string().min(5, 'Reason must be at least 5 characters').max(500),
  category: z.enum(['harassment', 'hate_speech', 'spam', 'impersonation', 'inappropriate_content', 'other']),
});
