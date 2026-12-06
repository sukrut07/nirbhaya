import { z } from 'zod';

export const ncrbRecordSchema = z.object({
  state_ut: z.string().min(2).max(100),
  district: z.string().min(2).max(100),
  year: z.number().int().min(2000).max(2030),
  assault_on_women_outrage_modesty: z.number().min(0),
  insult_to_modesty_of_women: z.number().min(0),
  kidnapping_abduction: z.number().min(0),
  cruelty_by_husband: z.number().min(0),
  rape_cases: z.number().min(0),
  population_estimate: z.number().positive().optional(),
  crime_rate_per_100k: z.number().min(0).optional(),
});

export const osmRecordSchema = z.object({
  osmId: z.string().min(1).max(50),
  type: z.enum(['node', 'way', 'relation']).default('node'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  amenity: z.string().max(80).optional(),
  highway: z.string().max(80).optional(),
  lit: z.string().max(50).optional(),
  sidewalk: z.string().max(50).optional(),
  name: z.string().max(200).optional(),
});

export const nirbhayaHazardSchema = z.object({
  reportId: z.string().min(1),
  issueType: z.string().min(2).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  verificationUpvotes: z.number().int().min(0).default(0),
  verificationDownvotes: z.number().int().min(0).default(0),
  civicStatus: z
    .enum(['submitted', 'acknowledged', 'in_progress', 'resolved'])
    .default('submitted'),
  createdAt: z.string().or(z.date()).optional(),
});

export const environmentalRecordSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  temperature: z.number().min(-50).max(60).default(26),
  precipitation: z.number().min(0).max(500).default(0),
  visibilityMeters: z.number().min(0).max(50000).default(10000),
  isNight: z.boolean().default(false),
  timestamp: z.string().optional(),
});

export type ValidatedNCRBRecord = z.infer<typeof ncrbRecordSchema>;
export type ValidatedOSMRecord = z.infer<typeof osmRecordSchema>;
export type ValidatedHazardRecord = z.infer<typeof nirbhayaHazardSchema>;
export type ValidatedEnvironmentalRecord = z.infer<typeof environmentalRecordSchema>;
