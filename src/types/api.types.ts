import { Request } from 'express';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  phoneNumber?: string;
  roles: Array<'user' | 'moderator' | 'civic_agent' | 'admin'>;
  isAnonymous?: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  idempotencyKey?: string;
  correlationId?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
  heading?: number;
  speed?: number;
  altitude?: number;
}
