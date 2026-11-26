import { Router } from 'express';
import { Role } from '@prisma/client';
import { CostingController } from '../controllers/costing.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get(
  '/dashboard',
  authorize(Role.ADMIN, Role.AUDITOR, Role.OWNER, Role.PRODUCTION_SUPERVISOR),
  CostingController.getDashboard
);

router.put(
  '/runs/:runId/overheads',
  authorize(Role.ADMIN, Role.OWNER, Role.PRODUCTION_SUPERVISOR),
  CostingController.updateRunOverheads
);

export default router;
