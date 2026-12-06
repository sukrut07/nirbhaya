import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables (.env in dev, .env.test in test)
if (process.env.NODE_ENV === 'test') {
  dotenv.config({ path: '.env.test' });
} else {
  dotenv.config();
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8080),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Firebase & Google Cloud
  GCP_PROJECT_ID: z.string().default('nirbhaya-safety-prod'),
  FIREBASE_PROJECT_ID: z.string().default('nirbhaya-safety-prod'),
  FIREBASE_STORAGE_BUCKET: z.string().default('nirbhaya-safety-prod.appspot.com'),
  FIREBASE_SERVICE_ACCOUNT_KEY: z.string().optional(),

  // Emulators
  USE_FIREBASE_EMULATORS: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
  FIRESTORE_EMULATOR_HOST: z.string().default('127.0.0.1:8080'),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().default('127.0.0.1:9099'),
  FIREBASE_STORAGE_EMULATOR_HOST: z.string().default('127.0.0.1:9199'),

  // Google Maps Platform
  GOOGLE_MAPS_API_KEY: z.string().default('AIzaSyPlaceholderForGoogleMapsApiKey'),

  // Google Gemini API / Vertex AI
  GEMINI_API_KEY: z.string().default('PlaceholderForGeminiApiKey'),
  GEMINI_MODEL: z.string().default('gemini-1.5-flash'),

  // Firebase App Check
  ENFORCE_APP_CHECK: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
  APP_CHECK_DEBUG_TOKEN: z.string().optional(),

  // ElevenLabs
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_DEFAULT_VOICE_ID: z.string().default('21m00Tcm4TlvDq8ikWAM'),

  // SMS / Voice Emergency Gateway
  SMS_GATEWAY_PROVIDER: z.string().default('mock'),
  SMS_GATEWAY_API_KEY: z.string().optional(),
  SMS_GATEWAY_SENDER_ID: z.string().default('NIRBHY'),

  // Security & CORS
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(120),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  throw new Error('Environment configuration validation failed');
}

export const env = parsed.data;
export type Environment = z.infer<typeof envSchema>;
