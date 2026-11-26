import { Router } from 'express';
import { Role } from '@prisma/client';
import { BillingController } from '../controllers/billing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.SALESMAN),
  BillingController.listPayments
);

router.post(
  '/',
  authorize(Role.ADMIN, Role.OWNER),
  BillingController.recordPayment
);

export default router;
