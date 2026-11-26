import { Router } from 'express';
import { Role } from '@prisma/client';
import { ProductController } from '../controllers/product.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { productSchema, updateProductSchema } from '../validators/masterData.validator';

const router = Router();

router.use(authenticate);

router.get('/', ProductController.list);
router.get('/:id', ProductController.getById);

router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  validateRequest(productSchema),
  ProductController.create
);

router.put(
  '/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  validateRequest(updateProductSchema),
  ProductController.update
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN, Role.OWNER),
  ProductController.toggleStatus
);

export default router;
