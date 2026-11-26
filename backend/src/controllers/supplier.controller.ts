import { Request, Response } from 'express';
import { SupplierService } from '../services/supplier.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class SupplierController {
  static async list(req: Request, res: Response) {
    try {
      const { state, search, isActive } = req.query;
      const activeFilter = isActive !== undefined ? isActive === 'true' : undefined;
      const suppliers = await SupplierService.listSuppliers(
        state as string | undefined,
        search as string | undefined,
        activeFilter
      );
      return sendSuccess(res, suppliers, 'Suppliers retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve suppliers', 500);
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const supplier = await SupplierService.getSupplierById(req.params.id);
      return sendSuccess(res, supplier, 'Supplier retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Supplier not found', 404);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const supplier = await SupplierService.createSupplier(userId, req.body);
      return sendSuccess(res, supplier, 'Supplier created successfully', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create supplier', 400);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const updated = await SupplierService.updateSupplier(userId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Supplier updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update supplier', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await SupplierService.toggleSupplierStatus(userId, req.params.id, isActive);
      return sendSuccess(res, updated, `Supplier ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle supplier status', 400);
    }
  }
}
