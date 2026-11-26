import { Router } from 'express';
import { Role } from '@prisma/client';
import { RawMaterialController } from '../controllers/rawMaterial.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { rawMaterialSchema, updateRawMaterialSchema } from '../validators/masterData.validator';

const router = Router();

router.use(authenticate);

router.get('/', RawMaterialController.list);
router.get('/:id', RawMaterialController.getById);

router.post(
  '/',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  validateRequest(rawMaterialSchema),
  RawMaterialController.create
);

router.put(
  '/:id',
  authorize(Role.ADMIN, Role.PRODUCTION_SUPERVISOR, Role.OWNER),
  validateRequest(updateRawMaterialSchema),
  RawMaterialController.update
);

router.patch(
  '/:id/status',
  authorize(Role.ADMIN, Role.OWNER),
  RawMaterialController.toggleStatus
);

export default router;
