import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../types/api.types';
import { authService } from './auth.service';
import {
  createUserProfileSchema,
  updateUserProfileSchema,
  blockUserSchema,
  reportUserSchema,
} from '../../validators/auth.validator';
import { successResponse } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';

export class AuthController {
  async createProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const validatedDto = createUserProfileSchema.parse(req.body);
      const profile = await authService.createUserProfile(
        req.user.uid,
        validatedDto,
        req.user.email,
        req.user.phoneNumber
      );

      successResponse(res, profile, 201, 'User profile created successfully');
    } catch (error) {
      next(error);
    }
  }

  async getMe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const profile = await authService.getUserProfile(req.user.uid);
      successResponse(res, profile, 200, 'Profile retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateMe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const validatedDto = updateUserProfileSchema.parse(req.body);
      const updatedProfile = await authService.updateUserProfile(req.user.uid, validatedDto);
      successResponse(res, updatedProfile, 200, 'Profile updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteMe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const result = await authService.deleteUserAccount(req.user.uid, req.body?.reason);
      successResponse(res, result, 200, 'Account data erasure scheduled successfully');
    } catch (error) {
      next(error);
    }
  }

  async getErasureStatus(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const status = await authService.getErasureStatus(req.user.uid);
      successResponse(res, status, 200, 'Data erasure job status retrieved');
    } catch (error) {
      next(error);
    }
  }

  async blockUser(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const validated = blockUserSchema.parse(req.body);
      await authService.blockUser(req.user.uid, validated.targetUserId);
      successResponse(res, null, 200, 'User successfully blocked');
    } catch (error) {
      next(error);
    }
  }

  async reportUser(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const validated = reportUserSchema.parse(req.body);
      const result = await authService.reportUser(
        req.user.uid,
        validated.targetUserId,
        validated.reason,
        validated.category
      );
      successResponse(res, result, 201, 'User report submitted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
