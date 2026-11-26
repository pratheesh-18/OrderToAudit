import { Router } from 'express';
import { Role } from '@prisma/client';
import { UserController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { createUserSchema, updateUserSchema } from '../validators/user.validator';

const router = Router();

// All user management routes require authentication
router.use(authenticate);

// Listing and inspecting users (accessible by ADMIN and OWNER)
router.get('/', authorize(Role.ADMIN, Role.OWNER), UserController.listUsers);
router.get('/:id', authorize(Role.ADMIN, Role.OWNER), UserController.getUserById);

// Creation, modification, and activation/deactivation (strictly ADMIN only)
router.post('/', authorize(Role.ADMIN), validateRequest(createUserSchema), UserController.createUser);
router.put('/:id', authorize(Role.ADMIN), validateRequest(updateUserSchema), UserController.updateUser);
router.patch('/:id/status', authorize(Role.ADMIN), UserController.toggleStatus);

export default router;
