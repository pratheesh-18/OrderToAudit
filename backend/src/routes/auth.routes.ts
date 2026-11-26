import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { loginSchema } from '../validators/auth.validator';
import { changePasswordSchema, updateProfileSchema } from '../validators/user.validator';

const router = Router();

// Public route
router.post('/login', validateRequest(loginSchema), AuthController.login);

// Protected routes
router.get('/me', authenticate, AuthController.me);
router.put('/profile', authenticate, validateRequest(updateProfileSchema), AuthController.updateProfile);
router.put('/change-password', authenticate, validateRequest(changePasswordSchema), AuthController.changePassword);
router.post('/logout', authenticate, AuthController.logout);

export default router;
