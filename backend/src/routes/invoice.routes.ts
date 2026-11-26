import { Router } from 'express';
import { Role } from '@prisma/client';
import { BillingController } from '../controllers/billing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.SALESMAN),
  BillingController.listInvoices
);

router.get(
  '/:id',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.SALESMAN),
  BillingController.getInvoiceById
);

router.get(
  '/:id/pdf',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.SALESMAN),
  BillingController.downloadInvoicePdf
);

router.post(
  '/',
  authorize(Role.ADMIN, Role.OWNER),
  BillingController.createInvoice
);

router.post(
  '/:id/credit-note',
  authorize(Role.ADMIN, Role.OWNER),
  BillingController.cancelWithCreditNote
);

export default router;
