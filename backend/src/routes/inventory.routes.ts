import { Router } from 'express';
import { Role } from '@prisma/client';
import { InventoryController } from '../controllers/inventory.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Stock summary
router.get(
  '/summary',
  authorize(Role.ADMIN, Role.SALESMAN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  InventoryController.getSummary
);

// Stock movement ledger
router.get(
  '/ledger',
  authorize(Role.ADMIN, Role.SALESMAN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  InventoryController.getLedger
);

// Stock reconciliation
router.get(
  '/reconcile/:itemType/:itemId',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.PRODUCTION_SUPERVISOR),
  InventoryController.reconcileItem
);

// Record initial opening balance
router.post(
  '/opening-stock',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  InventoryController.recordOpeningStock
);

// Record stock adjustment
router.post(
  '/adjustments',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  InventoryController.recordStockAdjustment
);

export default router;
