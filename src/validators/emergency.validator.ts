import { z } from 'zod';

export const startSafetySessionSchema = z.object({
  destinationName: z.string().max(100).optional(),
  destinationLatitude: z.number().min(-90).max(90).optional(),
  destinationLongitude: z.number().min(-180).max(180).optional(),
  expectedDurationMinutes: z.number().int().min(5, 'Minimum duration is 5 minutes').max(720, 'Maximum duration is 12 hours'),
  activeCircles: z.array(z.string()).default([]),
  initialLocation: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).default(10),
      batteryLevelPercent: z.number().min(0).max(100).optional(),
      connectivity: z.enum(['wifi', 'cellular', 'offline', 'unknown']).default('cellular'),
    })
    .optional(),
});

export const heartbeatSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).default(10),
  speedKmh: z.number().min(0).optional(),
  headingDegrees: z.number().min(0).max(360).optional(),
  batteryLevelPercent: z.number().min(0).max(100).optional(),
  isDeviceCharging: z.boolean().optional(),
  connectivity: z.enum(['wifi', 'cellular', 'offline', 'unknown']).default('cellular'),
  clientTimestamp: z.string().datetime().optional(),
});

export const checkinSchema = z.object({
  status: z.enum(['ok', 'extend_journey']),
  extensionMinutes: z.number().int().min(5).max(180).optional(),
});

export const createSOSSchema = z.object({
  severity: z.enum(['amber', 'red']).default('red'),
  triggerSource: z
    .enum(['manual_button', 'volume_key', 'missed_checkin_timeout', 'fall_detected'])
    .default('manual_button'),
  idempotencyKey: z.string().min(8, 'Idempotency key required to prevent duplicate alerts').max(64),
  sessionId: z.string().optional(),
  location: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).default(10),
      batteryLevelPercent: z.number().min(0).max(100).optional(),
      connectivity: z.enum(['wifi', 'cellular', 'offline', 'unknown']).default('cellular'),
    })
    .optional(),
  notes: z.string().max(300).optional(),
});

export const acknowledgeSOSSchema = z.object({
  contactId: z.string().min(1, 'Contact ID is required'),
  notes: z.string().max(200).optional(),
});

export const cancelAlertSchema = z.object({
  cancellationReason: z.string().min(3, 'Cancellation reason must be at least 3 characters').max(300),
});

export const expectedShutdownSchema = z.object({
  reason: z.enum(['low_battery', 'user_powered_off', 'flight_mode']).default('low_battery'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracyMeters: z.number().min(0).default(10),
  batteryLevelPercent: z.number().min(0).max(100).optional(),
});

export const endSafetySessionSchema = z.object({
  reason: z.enum(['arrived_safely', 'user_ended', 'escalated_to_sos', 'timeout']).default('arrived_safely'),
});
