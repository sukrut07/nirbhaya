import { z } from 'zod';

export const nearbyFacilitiesSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().min(500).max(25000).default(5000),
  category: z
    .enum([
      'all',
      'police_station',
      'women_help_desk',
      'one_stop_centre',
      'hospital',
      'ngo',
      'legal_aid',
      'verified_assistance_business',
    ])
    .default('all'),
});

export const routeQuerySchema = z.object({
  originLat: z.coerce.number().min(-90).max(90),
  originLng: z.coerce.number().min(-180).max(180),
  destLat: z.coerce.number().min(-90).max(90),
  destLng: z.coerce.number().min(-180).max(180),
  travelMode: z.enum(['walking', 'transit', 'driving', 'bicycling']).default('walking'),
  preferActivePublicAreas: z.coerce.boolean().default(true),
});

export const assistancePointsQuerySchema = z.object({
  category: z
    .enum([
      'all',
      'police_station',
      'women_help_desk',
      'one_stop_centre',
      'hospital',
      'ngo',
      'legal_aid',
      'verified_assistance_business',
    ])
    .optional(),
  city: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
});
