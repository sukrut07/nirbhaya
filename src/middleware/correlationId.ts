import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from '../types/api.types';

export const correlationIdMiddleware = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const headerCorrelationId = req.headers['x-correlation-id'] as string | undefined;
  const correlationId = headerCorrelationId || uuidv4();

  req.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);
  next();
};
