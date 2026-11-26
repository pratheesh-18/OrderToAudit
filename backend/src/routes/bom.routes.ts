import { Router } from 'express';
import { Role } from '@prisma/client';
import { BomController } from '../controllers/bom.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { bomSchema } from '../validators/masterData.validator';

const router = Router();

router.use(authenticate);

router.get('/', BomController.list);
router.get('/active/product/:productId', BomController.getActiveByProduct);
router.get('/:id', BomController.getById);

router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  validateRequest(bomSchema),
  BomController.createOrRevise
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  BomController.toggleStatus
);

export default router;
