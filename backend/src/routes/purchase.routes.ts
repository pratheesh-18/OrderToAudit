import { Router } from 'express';
import { Role } from '@prisma/client';
import { PurchaseController } from '../controllers/purchase.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// List purchases
router.get(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  PurchaseController.listPurchases
);

// Get single purchase by ID
router.get(
  '/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  PurchaseController.getPurchaseById
);

// Create purchase order / bill
router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  PurchaseController.createPurchase
);

// Update draft purchase
router.put(
  '/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  PurchaseController.updatePurchase
);

// Post purchase to inventory ledger
router.post(
  '/:id/post-inventory',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  PurchaseController.postToInventory
);

export default router;
