import { Request, Response } from 'express';
import { BomService } from '../services/bom.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class BomController {
  static async list(req: Request, res: Response) {
    try {
      const { productId, activeOnly } = req.query;
      const boms = await BomService.listBoms(
        productId as string | undefined,
        activeOnly === 'true'
      );
      return sendSuccess(res, boms, 'BOM recipes retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve BOMs', 500);
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const bom = await BomService.getBomById(req.params.id);
      return sendSuccess(res, bom, 'BOM recipe retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'BOM recipe not found', 404);
    }
  }

  static async getActiveByProduct(req: Request, res: Response) {
    try {
      const bom = await BomService.getActiveBomForProduct(req.params.productId);
      if (!bom) {
        return sendError(res, 'No active BOM recipe found for this product', 404);
      }
      return sendSuccess(res, bom, 'Active BOM recipe retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve active BOM', 500);
    }
  }

  static async createOrRevise(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const bom = await BomService.createOrReviseBom(userId, req.body);
      return sendSuccess(res, bom, `BOM Recipe v${bom.version} created/revised successfully`, 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create or revise BOM recipe', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await BomService.toggleBomStatus(userId, req.params.id, isActive);
      return sendSuccess(res, updated, `BOM version ${updated.version} ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle BOM status', 400);
    }
  }
}
