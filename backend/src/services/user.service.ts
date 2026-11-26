import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../config/db';
import { CreateUserInput, UpdateUserInput } from '../validators/user.validator';

export class UserService {
  static async listUsers(roleFilter?: Role, search?: string) {
    const where: any = {};

    if (roleFilter) {
      where.role = roleFilter;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users;
  }

  static async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  static async createUser(adminId: string, input: CreateUserInput) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existing) {
      throw new Error(`A user with email ${input.email} already exists`);
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        department: input.department,
        phone: input.phone,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
        createdAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'USER_CREATED',
        entityType: 'USER',
        entityId: user.id,
        userId: adminId,
        metadata: {
          createdUserEmail: user.email,
          role: user.role,
        },
      },
    });

    return user;
  }

  static async updateUser(adminId: string, userId: string, input: UpdateUserInput) {
    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      throw new Error('User not found');
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        role: input.role,
        department: input.department,
        phone: input.phone,
        isActive: input.isActive,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
        updatedAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: userId,
        userId: adminId,
        metadata: input,
      },
    });

    return updated;
  }

  static async toggleUserStatus(adminId: string, userId: string, isActive: boolean) {
    if (adminId === userId && !isActive) {
      throw new Error('You cannot deactivate your own administrative account');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new Error('User not found');
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        entityType: 'USER',
        entityId: userId,
        userId: adminId,
        metadata: {
          targetEmail: user.email,
          previousState: user.isActive,
          newState: isActive,
        },
      },
    });

    return updated;
  }
}
