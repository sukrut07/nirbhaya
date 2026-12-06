import rateLimit from 'express-rate-limit';
import { env } from '../config/environment';
import { RateLimitError } from '../utils/errors';
import { Request } from 'express';

// Helper to extract authenticated user ID or fall back to client IP
const getUserOrIpKey = (req: Request): string => {
  const user = (req as any).user;
  return user?.uid || req.ip || 'anonymous_client';
};

// 1. Standard API rate limiter (general reads and non-critical writes)
export const standardRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS || 60000,
  max: env.NODE_ENV === 'test' ? 10000 : env.RATE_LIMIT_MAX_REQUESTS || 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Too many requests, please try again shortly.'));
  },
});

// 2. Emergency SOS Rate Limiter (Allows rapid panic retries per user; never blocks entire shared NAT IP)
export const sosRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'test' ? 10000 : 30, // 30 req/min per user in prod
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Emergency SOS rate limit exceeded. Please wait a moment before retrying.'));
  },
});

// Alias for backwards compatibility
export const strictRateLimiter = sosRateLimiter;

// 3. Authentication & Account Registration Limiter (Strict IP-based to defeat credential stuffing & registration bots)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'test' ? 10000 : 25, // 25 attempts per 15 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ip || 'unknown_ip',
  handler: (req, res, next) => {
    next(new RateLimitError('Too many authentication attempts from this IP. Please try again after 15 minutes.'));
  },
});

// 4. GPS Heartbeats & Location Tracking Limiter (High throughput: 120 pings / min per active journey)
export const heartbeatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Location heartbeat rate limit exceeded. Reduce polling frequency.'));
  },
});

// 5. AI Services Limiter (Vertex AI / Gemini 1.5 Flash translation, audio transcription & report structuring)
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 20, // 20 requests / min per user
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('AI generation rate limit exceeded. Please wait a moment.'));
  },
});

// 6. Evidence & Media Upload Limiter (Prevents storage exhaustion)
export const uploadRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Media upload rate limit exceeded.'));
  },
});

// 7. Community Publishing Limiter (Anti-spam protection for posts and comments)
export const communityPublishingRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Community posting rate limit reached. Please wait before creating new posts.'));
  },
});

// 8. Direct Messaging Limiter (Prevents harassment and chat flooding)
export const messagingRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Messaging rate limit exceeded.'));
  },
});

// 9. Civic Hazard Reports Submission Limiter (Prevents flood attacks on civic authority cases)
export const reportsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  handler: (req, res, next) => {
    next(new RateLimitError('Hazard report submission limit reached. Please wait.'));
  },
});
