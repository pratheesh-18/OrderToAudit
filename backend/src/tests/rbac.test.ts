import assert from 'node:assert';
import test from 'node:test';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';
import { Role } from '@prisma/client';
import { prisma } from '../config/db';

test('RBAC: All 5 roles can authenticate with valid credentials', async () => {
  const rolesCredentials = [
    { email: 'admin@ordertoaudit.com', pass: 'admin123', expectedRole: Role.ADMIN },
    { email: 'sales@ordertoaudit.com', pass: 'sales123', expectedRole: Role.SALESMAN },
    { email: 'supervisor@ordertoaudit.com', pass: 'supervisor123', expectedRole: Role.PRODUCTION_SUPERVISOR },
    { email: 'auditor@ordertoaudit.com', pass: 'auditor123', expectedRole: Role.AUDITOR },
    { email: 'owner@ordertoaudit.com', pass: 'owner123', expectedRole: Role.OWNER },
  ];

  for (const cred of rolesCredentials) {
    const result = await AuthService.login({ email: cred.email, password: cred.pass });
    assert.ok(result.token, `Token should be issued for ${cred.email}`);
    assert.equal(result.user.role, cred.expectedRole, `User role must be ${cred.expectedRole}`);
    assert.equal((result.user as any).passwordHash, undefined, 'passwordHash must never be exposed');
  }
});

test('RBAC: Login fails with invalid password', async () => {
  await assert.rejects(
    async () => {
      await AuthService.login({ email: 'admin@ordertoaudit.com', password: 'incorrect_password' });
    },
    { message: 'Invalid email or password' }
  );
});

test('RBAC: Deactivated user cannot authenticate', async () => {
  await assert.rejects(
    async () => {
      await AuthService.login({ email: 'deactivated@ordertoaudit.com', password: 'staff123' });
    },
    { message: 'Your user account has been deactivated. Please contact your system administrator.' }
  );
});

test('RBAC: Admin can create new user and toggle active status', async () => {
  const admin = await prisma.user.findUnique({ where: { email: 'admin@ordertoaudit.com' } });
  assert.ok(admin, 'Admin must exist in DB');

  const testEmail = `test_operator_${Date.now()}@ordertoaudit.com`;
  const newUser = await UserService.createUser(admin.id, {
    name: 'Temporary Operator',
    email: testEmail,
    password: 'password123',
    role: Role.PRODUCTION_SUPERVISOR,
    department: 'Packaging & Dispatch',
    phone: '+91 90000 11111',
  });

  assert.equal(newUser.email, testEmail);
  assert.equal(newUser.isActive, true);

  // Deactivate
  const deactivated = await UserService.toggleUserStatus(admin.id, newUser.id, false);
  assert.equal(deactivated.isActive, false);

  // Reactivate
  const reactivated = await UserService.toggleUserStatus(admin.id, newUser.id, true);
  assert.equal(reactivated.isActive, true);

  // Clean up
  await prisma.auditLog.deleteMany({ where: { entityId: newUser.id } });
  await prisma.user.delete({ where: { id: newUser.id } });
});

test('RBAC: Admin cannot deactivate their own account', async () => {
  const admin = await prisma.user.findUnique({ where: { email: 'admin@ordertoaudit.com' } });
  assert.ok(admin);

  await assert.rejects(
    async () => {
      await UserService.toggleUserStatus(admin.id, admin.id, false);
    },
    { message: 'You cannot deactivate your own administrative account' }
  );
});
