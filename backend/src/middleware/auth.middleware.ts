import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { config } from '../config/environment';
import { prisma } from '../config/db';
import { sendError } from '../utils/apiResponse';
import { AuthenticatedUser } from '../types/express';

interface JwtPayload {
  id: string;
  email: string;
  role: Role;
  department?: string;
  iat: number;
  exp: number;
}

/**
 * Authenticates requests via Bearer JWT token.
 * Validates token signature, expiration, and ensures user is active in the database.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(
      res,
      'Authentication token required. Format: Bearer <token>',
      401,
      'Unauthorized access'
    );
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;

    // Verify user still exists and isActive in database
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
      },
    });

    if (!user) {
      return sendError(res, 'User record no longer exists', 401, 'Unauthorized');
    }

    if (!user.isActive) {
      return sendError(
        res,
        'Your user account has been deactivated. Please contact your system administrator.',
        401,
        'Account Deactivated'
      );
    }

    req.user = user as AuthenticatedUser;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, 'Session token has expired. Please sign in again.', 401, 'Token Expired');
    }
    return sendError(res, 'Invalid or malformed authentication token', 401, 'Invalid Token');
  }
}

/**
 * Authorizes access based on allowed user roles.
 */
export function authorize(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendError(res, 'Authentication required before authorization check', 401, 'Unauthorized');
    }

    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        `Access denied: Role '${req.user.role}' is not authorized to access this resource. Required: [${allowedRoles.join(', ')}]`,
        403,
        'Forbidden'
      );
    }

    next();
  };
}

export const requireAdmin = authorize(Role.ADMIN);
