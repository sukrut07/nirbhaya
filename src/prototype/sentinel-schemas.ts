import { z } from 'zod';
import { locales, segmentIds } from './workspace';

export const inputModalities = ['text', 'audio', 'image', 'multimodal'] as const;
export type SentinelInputModality = (typeof inputModalities)[number];

export const incidentCategories = [
  'reported_stalking_or_following',
  'physical_threats',
  'digital_harassment',
  'infrastructure_hazards',
  'mobility_disruption',
  'emergency_assistance',
  'accessibility_barriers',
  'unknown',
] as const;
export type SentinelIncidentCategory = (typeof incidentCategories)[number];

export const incidentCategoryLabels: Record<SentinelIncidentCategory, string> = {
  reported_stalking_or_following: 'Reported stalking or following',
  physical_threats: 'Physical threats',
  digital_harassment: 'Digital harassment',
  infrastructure_hazards: 'Infrastructure hazards',
  mobility_disruption: 'Mobility disruption',
  emergency_assistance: 'Emergency assistance',
  accessibility_barriers: 'Accessibility barriers',
  unknown: 'Unknown',
};

export const urgencyLevels = ['low', 'moderate', 'high', 'critical', 'unknown'] as const;
export type SentinelUrgency = (typeof urgencyLevels)[number];

export const verificationStatuses = [
  'unverified_claim',
  'media_validated',
  'partially_corroborated',
  'independently_corroborated',
  'insufficient_evidence',
  'conflicting_or_stale',
] as const;
export type SentinelVerificationStatus = (typeof verificationStatuses)[number];

export const actionAllowlist = [
  'open_emergency_dialer_112',
  'prepare_trusted_contact_message',
  'share_location_authorized_contacts',
  'locate_nearby_assistance_facilities',
  'generate_private_incident_record',
  'submit_civic_observation',
  'download_emergency_packet',
] as const;
export type SentinelActionType = (typeof actionAllowlist)[number];

export const audioMimeTypes = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg'] as const;
export const imageMimeTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const MAX_SENTINEL_AUDIO_BYTES = 4 * 1024 * 1024;
export const MAX_SENTINEL_IMAGE_BYTES = 2 * 1024 * 1024;

export const sentinelLocationContextSchema = z.object({
  consentGranted: z.boolean(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracyMeters: z.number().positive().max(100_000).optional(),
  capturedAt: z.number().int().positive().optional(),
  segment: z.enum(segmentIds).optional(),
}).strict();

export const sentinelAnalyzeRequestSchema = z.object({
  requestId: z.string().uuid().optional(),
  text: z.string().trim().max(2000).optional(),
  locale: z.enum(locales).default('en'),
  audio: z.object({
    mimeType: z.enum(audioMimeTypes),
    data: z.string().min(16).max(Math.ceil(MAX_SENTINEL_AUDIO_BYTES / 3) * 4 + 16).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    durationSeconds: z.number().min(0.5).max(120),
    capturedAt: z.number().int().positive().optional(),
  }).strict().optional(),
  image: z.object({
    mimeType: z.enum(imageMimeTypes),
    data: z.string().min(16).max(Math.ceil(MAX_SENTINEL_IMAGE_BYTES / 3) * 4 + 16).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    capturedAt: z.number().int().positive().optional(),
    sourceHint: z.enum(['camera_photo', 'uploaded_image', 'message_screenshot']).optional(),
  }).strict().optional(),
  locationContext: sentinelLocationContextSchema.optional(),
  contextHints: z.object({
    weatherSummary: z.string().trim().max(240).optional(),
    communityNote: z.string().trim().max(300).optional(),
  }).strict().optional(),
}).strict().superRefine((value, ctx) => {
  const hasUsableText = Boolean(value.text && value.text.length >= 3);
  if (!hasUsableText && !value.audio && !value.image) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Provide text (at least 3 characters), an audio recording, or an image.',
      path: ['text'],
    });
  }
});
export type SentinelAnalyzeRequest = z.infer<typeof sentinelAnalyzeRequestSchema>;

export const sentinelGeminiOutputSchema = z.object({
  detectedLanguage: z.enum(['en', 'mr', 'hi', 'mixed', 'unknown']),
  transcription: z.string().trim().min(1).max(1200).nullable(),
  incidentCategory: z.enum(incidentCategories),
  userIntent: z.string().trim().min(3).max(240),
  summary: z.string().trim().min(5).max(520),
  observations: z.array(z.string().trim().min(2).max(240)).max(6),
  reportedClaims: z.array(z.string().trim().min(2).max(240)).max(6),
  unknownInformation: z.array(z.string().trim().min(2).max(180)).max(6),
  reportedUrgency: z.enum(urgencyLevels),
}).strict();
export type SentinelGeminiOutput = z.infer<typeof sentinelGeminiOutputSchema>;

export const evidenceReferenceSchema = z.object({
  id: z.string(),
  modality: z.enum(['text', 'audio', 'image', 'location', 'context']),
  provenance: z.enum([
    'user_text_claim',
    'live_audio_recording',
    'camera_or_uploaded_image',
    'message_screenshot_unverified',
    'device_gps_consented',
    'public_facility_context',
    'corridor_report_record',
  ]),
  integrityVerified: z.boolean(),
  format: z.string().optional(),
  byteLength: z.number().int().nonnegative().optional(),
  sha256Prefix: z.string().optional(),
  exifStripped: z.boolean().optional(),
  timestampAvailable: z.boolean(),
  details: z.string(),
}).strict();
export type EvidenceReference = z.infer<typeof evidenceReferenceSchema>;

export const proposedActionSchema = z.object({
  actionType: z.enum(actionAllowlist),
  title: z.string(),
  explanation: z.string(),
  permissionRequirement: z.string(),
  permitted: z.boolean(),
  blockedReason: z.string().optional(),
  deliveryMode: z.enum(['real_device_handoff', 'real_persistent_sandbox', 'simulated_notification']),
  status: z.enum(['proposed', 'blocked_permission', 'executed', 'acknowledged']),
  executedAt: z.number().int().positive().optional(),
  executionResult: z.string().optional(),
}).strict();
export type ProposedAction = z.infer<typeof proposedActionSchema>;

export const incidentActionExecuteSchema = z.object({
  actionType: z.enum(actionAllowlist),
  requestId: z.string().uuid(),
  segment: z.enum(segmentIds).optional(),
  note: z.string().trim().min(3).max(300).optional(),
}).strict();
export type IncidentActionExecuteInput = z.infer<typeof incidentActionExecuteSchema>;

export const sentinelIncidentSchema = z.object({
  id: z.string().uuid(),
  requestId: z.string().uuid().optional(),
  inputModality: z.enum(inputModalities),
  detectedLanguage: z.enum(['en', 'mr', 'hi', 'mixed', 'unknown']),
  transcription: z.string().nullable(),
  incidentCategory: z.enum(incidentCategories),
  userIntent: z.string(),
  summary: z.string(),
  observations: z.array(z.string()),
  reportedClaims: z.array(z.string()),
  evidenceReferences: z.array(evidenceReferenceSchema),
  unknownInformation: z.array(z.string()),
  reportedUrgency: z.enum(urgencyLevels),
  locationContext: z.object({
    consentGranted: z.boolean(),
    segment: z.enum(segmentIds).nullable(),
    gpsStatus: z.enum(['fresh', 'stale', 'coarse', 'missing', 'consent_withheld']),
    accuracyMeters: z.number().nullable(),
    latitudeQuantized: z.number().nullable(),
    longitudeQuantized: z.number().nullable(),
    capturedAt: z.number().int().positive().nullable(),
  }).strict(),
  verificationStatus: z.enum(verificationStatuses),
  verificationChecks: z.object({
    mediaFormatValid: z.boolean(),
    exifMetadataStripped: z.boolean(),
    timestampAvailable: z.boolean(),
    gpsFreshness: z.enum(['fresh', 'stale', 'coarse', 'missing', 'consent_withheld']),
    duplicateDetected: z.boolean(),
    corroboratingReportCount: z.number().int().nonnegative(),
    expiredRelatedReportCount: z.number().int().nonnegative(),
    conflictingSignalsDetected: z.boolean(),
  }).strict(),
  epistemicSeparation: z.object({
    userReportedInformation: z.array(z.string()),
    extractedObservations: z.array(z.string()),
    validatedMetadata: z.array(z.string()),
    independentlyCorroboratedInformation: z.array(z.string()),
    unverifiedAllegations: z.array(z.string()),
    unknownInformation: z.array(z.string()),
  }).strict(),
  proposedActions: z.array(proposedActionSchema),
  aiMetadata: z.object({
    provider: z.enum(['gemini', 'manual']),
    model: z.string().nullable(),
    latencyMs: z.number().nonnegative().nullable(),
    promptTokenCount: z.number().int().nonnegative().nullable(),
    candidatesTokenCount: z.number().int().nonnegative().nullable(),
  }).strict(),
  disclaimer: z.string(),
  createdAt: z.number().int().positive(),
  executedActionIds: z.array(z.string()).default([]),
}).strict();
export type SentinelIncident = z.infer<typeof sentinelIncidentSchema>;
