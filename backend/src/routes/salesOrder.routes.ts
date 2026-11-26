import { Router } from 'express';
import { Role } from '@prisma/client';
import { SalesOrderController } from '../controllers/salesOrder.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Pricing resolution & configuration
router.get(
  '/pricing/:customerId',
  authorize(Role.ADMIN, Role.SALESMAN, Role.AUDITOR, Role.OWNER),
  SalesOrderController.getCustomerPricing
);

router.post(
  '/pricing',
  authorize(Role.ADMIN, Role.OWNER),
  SalesOrderController.setCustomerPrice
);

// Dashboard stats
router.get(
  '/stats',
  authorize(Role.ADMIN, Role.SALESMAN, Role.AUDITOR, Role.OWNER),
  SalesOrderController.getStats
);

// List & view orders
router.get(
  '/',
  authorize(Role.ADMIN, Role.SALESMAN, Role.AUDITOR, Role.OWNER),
  SalesOrderController.list
);

router.get(
  '/:id',
  authorize(Role.ADMIN, Role.SALESMAN, Role.AUDITOR, Role.OWNER),
  SalesOrderController.getById
);

// Create order
router.post(
  '/',
  authorize(Role.ADMIN, Role.SALESMAN, Role.OWNER),
  SalesOrderController.create
);

// Edit pending order
router.put(
  '/:id',
  authorize(Role.ADMIN, Role.OWNER),
  SalesOrderController.update
);

// Admin approval, rejection & dispatch
router.post(
  '/:id/approve',
  authorize(Role.ADMIN, Role.OWNER),
  SalesOrderController.approve
);

router.post(
  '/:id/reject',
  authorize(Role.ADMIN, Role.OWNER),
  SalesOrderController.reject
);

router.post(
  '/:id/dispatch',
  authorize(Role.ADMIN, Role.OWNER),
  SalesOrderController.dispatch
);

export default router;
