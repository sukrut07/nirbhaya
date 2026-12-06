/**
 * Input sanitization utility to prevent XSS, script injection, and control character poisoning.
 */
export const sanitizeText = (input: string): string => {
  if (!input || typeof input !== 'string') return '';

  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Strip script tags
    .replace(/javascript:[^"']*/gi, '')                                   // Strip javascript: URLs
    .replace(/onload\s*=\s*["'][^"']*["']/gi, '')                         // Strip event handlers
    .replace(/onerror\s*=\s*["'][^"']*["']/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')     // Strip control characters
    .trim();
};

export const sanitizeObject = <T extends Record<string, any>>(obj: T): T => {
  if (!obj || typeof obj !== 'object') return obj;

  const sanitized: any = Array.isArray(obj) ? [] : {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeText(value);
    } else if (value && typeof value === 'object') {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized as T;
};
