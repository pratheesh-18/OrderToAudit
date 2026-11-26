import { Router } from 'express';
import { Role } from '@prisma/client';
import { BillingController } from '../controllers/billing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  BillingController.listDispatches
);

router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  BillingController.createDispatch
);

export default router;
