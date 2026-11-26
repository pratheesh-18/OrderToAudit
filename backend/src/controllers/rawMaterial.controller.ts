import { Request, Response } from 'express';
import { RawMaterialService } from '../services/rawMaterial.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class RawMaterialController {
  static async list(req: Request, res: Response) {
    try {
      const { category, lowStockOnly, search, isActive } = req.query;
      const isLowStock = lowStockOnly === 'true';
      const activeFilter = isActive !== undefined ? isActive === 'true' : undefined;
      const materials = await RawMaterialService.listRawMaterials(
        category as string | undefined,
        isLowStock,
        search as string | undefined,
        activeFilter
      );
      return sendSuccess(res, materials, 'Raw materials retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve raw materials', 500);
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const material = await RawMaterialService.getRawMaterialById(req.params.id);
      return sendSuccess(res, material, 'Raw material retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Raw material not found', 404);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const material = await RawMaterialService.createRawMaterial(userId, req.body);
      return sendSuccess(res, material, 'Raw material created successfully', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create raw material', 400);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const updated = await RawMaterialService.updateRawMaterial(userId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Raw material updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update raw material', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await RawMaterialService.toggleRawMaterialStatus(userId, req.params.id, isActive);
      return sendSuccess(res, updated, `Raw material ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle raw material status', 400);
    }
  }
}
