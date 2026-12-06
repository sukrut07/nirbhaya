import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/errors';
import { errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): Response => {
  // 1. Zod Validation Errors
  if (err instanceof ZodError) {
    const formattedErrors = err.issues.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return errorResponse(res, 'Request validation failed', 400, 'VALIDATION_ERROR', formattedErrors);
  }

  // 2. Custom Domain ApiErrors
  if (err instanceof ApiError) {
    return errorResponse(res, err.message, err.statusCode, err.errorCode, err.details);
  }

  // 3. Firebase Auth Errors
  if ('code' in err && typeof (err as { code: unknown }).code === 'string') {
    const firebaseCode = (err as { code: string }).code;
    if (firebaseCode === 'auth/id-token-expired') {
      return errorResponse(res, 'Authentication token has expired', 401, 'TOKEN_EXPIRED');
    }
    if (firebaseCode === 'auth/argument-error' || firebaseCode === 'auth/invalid-id-token') {
      return errorResponse(res, 'Invalid authentication token', 401, 'INVALID_TOKEN');
    }
    if (firebaseCode === 'auth/user-not-found') {
      return errorResponse(res, 'User record not found in authentication system', 404, 'USER_NOT_FOUND');
    }
  }

  // 4. Unhandled / Unexpected Errors
  logger.error('Unhandled server exception', err, {
    method: req.method,
    url: req.path,
    ip: req.ip,
  });

  return errorResponse(
    res,
    'An unexpected internal server error occurred',
    500,
    'INTERNAL_SERVER_ERROR',
    process.env.NODE_ENV === 'development' ? { message: err.message, stack: err.stack } : undefined
  );
};
