import assert from 'node:assert';
import test from 'node:test';
import { loginSchema } from '../validators/auth.validator';
import { AuthService } from '../services/auth.service';

test('Auth Validator rejects invalid email and short passwords', async () => {
  const invalidEmailResult = loginSchema.safeParse({ email: 'invalid-email', password: '123' });
  assert.equal(invalidEmailResult.success, false, 'Invalid email must fail validation');

  const validResult = loginSchema.safeParse({ email: 'admin@ordertoaudit.com', password: 'admin123' });
  assert.equal(validResult.success, true, 'Valid credentials format must pass validation');
});

test('AuthService logs in admin user and returns valid JWT token', async () => {
  const result = await AuthService.login({
    email: 'admin@ordertoaudit.com',
    password: 'admin123',
  });

  assert.ok(result.token, 'A valid JWT token should be returned');
  assert.equal(result.user.email, 'admin@ordertoaudit.com');
  assert.equal(result.user.role, 'ADMIN');
});

test('AuthService rejects invalid credentials with error', async () => {
  await assert.rejects(
    async () => {
      await AuthService.login({
        email: 'admin@ordertoaudit.com',
        password: 'wrong_password_999',
      });
    },
    {
      message: 'Invalid email or password',
    }
  );
});
