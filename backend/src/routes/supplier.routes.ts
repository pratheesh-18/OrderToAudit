import { Router } from 'express';
import { Role } from '@prisma/client';
import { SupplierController } from '../controllers/supplier.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { supplierSchema, updateSupplierSchema } from '../validators/masterData.validator';

const router = Router();

router.use(authenticate);

router.get('/', SupplierController.list);
router.get('/:id', SupplierController.getById);

router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  validateRequest(supplierSchema),
  SupplierController.create
);

router.put(
  '/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  validateRequest(updateSupplierSchema),
  SupplierController.update
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN, Role.OWNER),
  SupplierController.toggleStatus
);

export default router;
