import { z } from 'zod';

export const createCommunitySchema = z.object({
  name: z.string().min(3, 'Community name must be at least 3 characters').max(60),
  description: z.string().min(10, 'Description must be at least 10 characters').max(500),
  bannerImage: z.string().url().optional(),
  iconImage: z.string().url().optional(),
  guidelines: z.array(z.string()).default([]),
  isPrivate: z.boolean().default(false),
});

export const createPostSchema = z.object({
  communityId: z.string().min(1, 'Community ID is required'),
  title: z.string().min(5, 'Title must be at least 5 characters').max(150),
  content: z.string().min(10, 'Content must be at least 10 characters').max(5000),
  isAnonymous: z.boolean().default(false),
  tags: z.array(z.string()).max(5).default([]),
  mediaUrls: z.array(z.string().url()).max(4).optional(),
});

export const updatePostSchema = z.object({
  title: z.string().min(5).max(150).optional(),
  content: z.string().min(10).max(5000).optional(),
  tags: z.array(z.string()).max(5).optional(),
});

export const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(1000),
  isAnonymous: z.boolean().default(false),
  parentCommentId: z.string().optional(),
});

export const voteSchema = z.object({
  targetType: z.enum(['post', 'comment']),
  voteType: z.union([z.literal(1), z.literal(-1)]), // 1 for upvote, -1 for downvote
});

export const createEventSchema = z.object({
  title: z.string().min(5).max(100),
  description: z.string().min(10).max(1000),
  locationName: z.string().min(3).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  capacity: z.number().int().min(2).max(500).default(50),
  guidelines: z.array(z.string()).optional(),
});

export const createPodSchema = z.object({
  title: z.string().min(4).max(100),
  originName: z.string().min(2).max(80),
  destinationName: z.string().min(2).max(80),
  departureTime: z.string().min(3).max(60),
  transportMode: z.enum(['metro', 'walk', 'bus', 'cab_share']).default('metro'),
  maxMembers: z.number().int().min(2).max(12).default(6),
  notes: z.string().max(300).optional(),
});

export const vouchUserSchema = z.object({
  targetIdentifier: z.string().min(2).max(100),
  context: z.string().min(5).max(240),
  relationship: z.enum(['commute_companion', 'neighbourhood_peer', 'campus_circle', 'community_host']).default('commute_companion'),
});

export const createReferralSchema = z.object({
  inviteeLabel: z.string().min(2).max(80).optional(),
  channel: z.enum(['qr', 'link', 'circle']).default('qr'),
});
