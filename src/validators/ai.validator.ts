import { z } from 'zod';

export const translateSchema = z.object({
  text: z.string().min(1, 'Text cannot be empty').max(5000),
  sourceLanguage: z.enum(['en', 'hi', 'mr', 'auto']).default('auto'),
  targetLanguage: z.enum(['en', 'hi', 'mr']).default('en'),
});

export const moderateSchema = z.object({
  content: z.string().min(1, 'Content cannot be empty').max(5000),
  context: z.enum(['post', 'comment', 'report', 'message']).default('post'),
});

export const transcribeSchema = z.object({
  audioBase64: z.string().min(1, 'Audio base64 data required'),
  mimeType: z.string().default('audio/wav'),
  language: z.enum(['en', 'hi', 'mr', 'auto']).default('auto'),
});

export const structureReportSchema = z.object({
  rawText: z.string().min(5, 'Raw incident description must be at least 5 characters').max(3000),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).default('en'),
});
