import { z } from 'zod';

export const addTrustedContactSchema = z.object({
  contactUserId: z.string().optional(),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  phoneNumber: z.string().regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format'),
  email: z.string().email('Invalid email address').optional(),
  relationship: z.enum(['family', 'friend', 'colleague', 'partner', 'other']).default('friend'),
  isPrimaryEmergencyContact: z.boolean().default(false),
  canReceiveSOS: z.boolean().default(true),
  canViewLocationOnAmber: z.boolean().default(false),
  canViewLocationOnRed: z.boolean().default(true),
  circleIds: z.array(z.string()).default([]),
});

export const updateTrustedContactSchema = addTrustedContactSchema.partial();

export const verifyContactSchema = z.object({
  verificationCode: z.string().length(6, 'Verification code must be 6 digits').optional(),
  confirmByConsent: z.boolean().default(true),
});

export const createCircleSchema = z.object({
  name: z.string().min(2, 'Circle name must be at least 2 characters').max(50),
  description: z.string().max(200).optional(),
  memberContactIds: z.array(z.string()).default([]),
  autoAlertOnAmber: z.boolean().default(false),
  autoAlertOnRed: z.boolean().default(true),
});

export const updatePrivacyPreferencesSchema = z.object({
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
});
