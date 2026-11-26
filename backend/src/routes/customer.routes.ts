import { Router } from 'express';
import { Role } from '@prisma/client';
import { CustomerController } from '../controllers/customer.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { customerSchema, updateCustomerSchema } from '../validators/masterData.validator';

const router = Router();

router.use(authenticate);

router.get('/', CustomerController.list);
router.get('/:id', CustomerController.getById);

router.post(
  '/',
  authorize(Role.ADMIN, Role.SALESMAN, Role.OWNER),
  validateRequest(customerSchema),
  CustomerController.create
);

router.put(
  '/:id',
  authorize(Role.ADMIN, Role.SALESMAN, Role.OWNER),
  validateRequest(updateCustomerSchema),
  CustomerController.update
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN, Role.OWNER),
  CustomerController.toggleStatus
);

export default router;
