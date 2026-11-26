import { Router } from 'express';
import { Role } from '@prisma/client';
import { ReportController } from '../controllers/report.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

// Owner Executive Dashboard
router.get(
  '/owner-dashboard',
  authorize(Role.ADMIN, Role.OWNER, Role.AUDITOR),
  ReportController.getOwnerDashboard
);

// Export Report (CSV / XLSX / PDF)
router.get(
  '/:reportKey/export',
  authorize(Role.ADMIN, Role.OWNER, Role.AUDITOR, Role.PRODUCTION_SUPERVISOR, Role.SALESMAN),
  ReportController.exportReport
);

// View Report Data
router.get(
  '/:reportKey',
  authorize(Role.ADMIN, Role.OWNER, Role.AUDITOR, Role.PRODUCTION_SUPERVISOR, Role.SALESMAN),
  ReportController.getReport
);

export default router;
