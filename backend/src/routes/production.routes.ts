import { Router } from 'express';
import { Role } from '@prisma/client';
import { ProductionController } from '../controllers/production.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

// Get calculated BOM requirements for product & batch size
router.get(
  '/bom-requirements/:productId',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  ProductionController.getBomRequirements
);

// List production runs
router.get(
  '/runs',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER, Role.SALESMAN),
  ProductionController.listRuns
);

// Get single production run details with material variances
router.get(
  '/runs/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.AUDITOR, Role.OWNER),
  ProductionController.getRunById
);

// Submit and post production run
router.post(
  '/runs',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  ProductionController.createRun
);

export default router;
