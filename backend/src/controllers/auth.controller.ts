import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class AuthController {
  static async login(req: Request, res: Response) {
    try {
      const result = await AuthService.login(req.body);
      return sendSuccess(res, result, 'Login successful');
    } catch (error: any) {
      return sendError(res, error.message || 'Authentication failed', 401);
    }
  }

  static async me(req: Request, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401);
      }
      const profile = await AuthService.getProfile(req.user.id);
      return sendSuccess(res, profile, 'Profile retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve profile', 404);
    }
  }

  static async updateProfile(req: Request, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401);
      }
      const updated = await AuthService.updateProfile(req.user.id, req.body);
      return sendSuccess(res, updated, 'Profile updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update profile', 400);
    }
  }

  static async changePassword(req: Request, res: Response) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401);
      }
      const result = await AuthService.changePassword(req.user.id, req.body);
      return sendSuccess(res, result, 'Password changed successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to change password', 400);
    }
  }

  static async logout(req: Request, res: Response) {
    return sendSuccess(res, { loggedOut: true }, 'Successfully logged out');
  }
}
