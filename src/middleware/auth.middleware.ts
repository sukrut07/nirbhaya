import { Response, NextFunction } from 'express';
import { auth, appCheck, db } from '../config/firebase';
import { env } from '../config/environment';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { AuthenticatedRequest, AuthenticatedUser } from '../types/api.types';
import { UserRole } from '../types/user.types';
import { logger } from '../utils/logger';

/**
 * Middleware to verify Firebase ID Token and optionally Firebase App Check
 */
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // 1. Verify App Check if enforced
    if (env.ENFORCE_APP_CHECK) {
      const appCheckToken = req.header('X-Firebase-AppCheck');
      if (!appCheckToken) {
        throw new ForbiddenError('Missing Firebase App Check token', 'APP_CHECK_MISSING');
      }
      try {
        await appCheck.verifyToken(appCheckToken);
      } catch (appCheckErr) {
        logger.warn('App Check verification failed', undefined, appCheckErr as Error);
        throw new ForbiddenError('Invalid Firebase App Check token', 'APP_CHECK_INVALID');
      }
    }

    // 2. Extract Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or malformed Authorization header. Expected Bearer token');
    }

    const idToken = authHeader.split('Bearer ')[1];

    // 3. Verify Firebase ID token
    // In test environment, allow simulated test tokens if testing against mocked/stubbed auth
    let decodedToken;
    try {
      if (env.NODE_ENV === 'test' && idToken.startsWith('test-token-')) {
        const testUid = idToken.replace('test-token-', '');
        decodedToken = {
          uid: testUid,
          email: `${testUid}@nirbhaya.internal`,
          roles: ['user'],
        };
      } else {
        // Enforce token revocation check (second argument true)
        decodedToken = await auth.verifyIdToken(idToken, true);
      }
    } catch (tokenErr: unknown) {
      throw new UnauthorizedError('Invalid or expired authentication token', 'INVALID_AUTH_TOKEN');
    }

    // 4. Check user record in Firestore to verify account is active
    const userSnap = await db.collection('users').doc(decodedToken.uid).get();
    const userData = userSnap.data();

    if (userData && userData.accountStatus === 'suspended') {
      throw new ForbiddenError('Account has been suspended', 'ACCOUNT_SUSPENDED');
    }

    if (userData && userData.accountStatus === 'deleted') {
      throw new ForbiddenError('Account has been deleted', 'ACCOUNT_DELETED');
    }

    const roles: UserRole[] = userData?.roles || (decodedToken.roles as UserRole[]) || ['user'];

    const authenticatedUser: AuthenticatedUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      phoneNumber: decodedToken.phone_number,
      roles,
      isAnonymous: decodedToken.firebase?.sign_in_provider === 'anonymous',
    };

    req.user = authenticatedUser;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to enforce role-based access control (RBAC)
 */
export const requireRoles = (allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('User authentication required'));
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return next(
        new ForbiddenError(
          `Insufficient permissions. Required one of: ${allowedRoles.join(', ')}`,
          'INSUFFICIENT_ROLE'
        )
      );
    }

    next();
  };
};

/**
 * Optional authentication: attaches req.user if token is present, otherwise proceeds
 */
export const optionalAuthenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return authenticate(req, res, next);
};
