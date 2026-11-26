import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { LoginInput } from '../validators/auth.validator';
import { ChangePasswordInput, UpdateProfileInput } from '../validators/user.validator';
import { prisma } from '../config/db';
import { config } from '../config/environment';

export class AuthService {
  static async login(credentials: LoginInput) {
    const { email, password } = credentials;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new Error('Invalid email or password');
    }

    if (!user.isActive) {
      throw new Error('Your user account has been deactivated. Please contact your system administrator.');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new Error('Invalid email or password');
    }

    // Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Record audit event
    await prisma.auditLog.create({
      data: {
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: user.id,
        userId: user.id,
        metadata: {
          role: user.role,
          email: user.email,
          timestamp: new Date().toISOString(),
        },
      },
    });

    // Generate JWT token with role claims
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        department: user.department,
      },
      config.jwtSecret,
      { expiresIn: '8h' }
    );

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
        phone: user.phone,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  static async getProfile(userId: string) {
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
      },
    });

    if (!user) {
      throw new Error('User profile not found');
    }

    return user;
  }

  static async updateProfile(userId: string, data: UpdateProfileInput) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name,
        department: data.department,
        phone: data.phone,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'PROFILE_UPDATED',
        entityType: 'USER',
        entityId: userId,
        userId: userId,
        metadata: data,
      },
    });

    return updated;
  }

  static async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const isMatch = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new Error('Current password is incorrect');
    }

    const newHashed = await bcrypt.hash(input.newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHashed },
    });

    await prisma.auditLog.create({
      data: {
        action: 'PASSWORD_CHANGED',
        entityType: 'USER',
        entityId: userId,
        userId: userId,
        metadata: {
          timestamp: new Date().toISOString(),
        },
      },
    });

    return { message: 'Password updated successfully' };
  }
}
