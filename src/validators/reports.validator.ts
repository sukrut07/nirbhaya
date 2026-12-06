import { z } from 'zod';

export const createReportSchema = z.object({
  issueType: z.enum([
    'broken_streetlight',
    'dark_stretch',
    'harassment_hotspot',
    'broken_footpath',
    'inaccessible_transit',
    'deserted_underpass',
    'other',
  ]),
  title: z.string().min(5, 'Title must be at least 5 characters').max(120),
  description: z.string().min(10, 'Description must be at least 10 characters').max(3000),
  locationName: z.string().min(3).max(150),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  photoUrls: z.array(z.string().url()).max(5).optional(),
  audioUrl: z.string().url().optional(),
  isAnonymous: z.boolean().default(true),
});

export const verifyReportSchema = z.object({
  isConfirming: z.boolean(), // true = confirms issue exists, false = disputes/resolved
  comment: z.string().max(300).optional(),
});

export const createPrivateEvidenceSchema = z.object({
  title: z.string().min(3).max(150),
  incidentType: z.string().min(2).max(80),
  notesEncrypted: z.string().max(10000).optional(),
  mediaFilePaths: z.array(z.string()).max(10).default([]),
  incidentTimestamp: z.string().datetime(),
  retentionDays: z.number().int().min(1).max(3650).default(365), // 1 day to 10 years
});

export const createCivicCaseSchema = z.object({
  reportId: z.string().min(1, 'Report ID is required'),
  organisationId: z.string().min(1, 'Organisation ID is required'),
  assignedOfficerName: z.string().max(100).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  deadlineDate: z.string().datetime().optional(),
});

export const updateCivicCaseSchema = z.object({
  status: z.enum(['assigned', 'investigating', 'action_taken', 'closed']).optional(),
  assignedOfficerName: z.string().max(100).optional(),
  resolutionNotes: z.string().max(1000).optional(),
  correctiveEvidenceUrls: z.array(z.string().url()).max(5).optional(),
});
