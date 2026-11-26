import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { UserService } from '../services/user.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class UserController {
  static async listUsers(req: Request, res: Response) {
    try {
      const { role, search } = req.query;
      const roleFilter = role && Object.values(Role).includes(role as Role) ? (role as Role) : undefined;
      const users = await UserService.listUsers(roleFilter, search as string | undefined);
      return sendSuccess(res, users, 'Users retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve users', 500);
    }
  }

  static async getUserById(req: Request, res: Response) {
    try {
      const user = await UserService.getUserById(req.params.id);
      return sendSuccess(res, user, 'User retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'User not found', 404);
    }
  }

  static async createUser(req: Request, res: Response) {
    try {
      const adminId = req.user?.id || 'system';
      const user = await UserService.createUser(adminId, req.body);
      return sendSuccess(res, user, 'User created successfully', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create user', 400);
    }
  }

  static async updateUser(req: Request, res: Response) {
    try {
      const adminId = req.user?.id || 'system';
      const updated = await UserService.updateUser(adminId, req.params.id, req.body);
      return sendSuccess(res, updated, 'User updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update user', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const adminId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await UserService.toggleUserStatus(adminId, req.params.id, isActive);
      return sendSuccess(
        res,
        updated,
        `User ${isActive ? 'activated' : 'deactivated'} successfully`
      );
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle user status', 400);
    }
  }
}
