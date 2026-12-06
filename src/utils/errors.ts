export class ApiError extends Error {
  public statusCode: number;
  public errorCode: string;
  public details?: unknown;

  constructor(statusCode: number, message: string, errorCode = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends ApiError {
  constructor(message = 'Bad Request', errorCode = 'BAD_REQUEST', details?: unknown) {
    super(400, message, errorCode, details);
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = 'Unauthorized', errorCode = 'UNAUTHORIZED', details?: unknown) {
    super(401, message, errorCode, details);
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = 'Forbidden', errorCode = 'FORBIDDEN', details?: unknown) {
    super(403, message, errorCode, details);
  }
}

export class NotFoundError extends ApiError {
  constructor(message = 'Resource Not Found', errorCode = 'NOT_FOUND', details?: unknown) {
    super(404, message, errorCode, details);
  }
}

export class ConflictError extends ApiError {
  constructor(message = 'Resource Conflict', errorCode = 'CONFLICT', details?: unknown) {
    super(409, message, errorCode, details);
  }
}

export class RateLimitError extends ApiError {
  constructor(message = 'Too Many Requests', errorCode = 'RATE_LIMIT_EXCEEDED', details?: unknown) {
    super(429, message, errorCode, details);
  }
}

export class InternalServerError extends ApiError {
  constructor(message = 'Internal Server Error', errorCode = 'INTERNAL_SERVER_ERROR', details?: unknown) {
    super(500, message, errorCode, details);
  }
}
