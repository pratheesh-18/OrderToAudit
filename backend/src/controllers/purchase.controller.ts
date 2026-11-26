import { Request, Response } from 'express';
import { PurchaseService } from '../services/purchase.service';
import {
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
} from '../validators/inventory.validator';

export class PurchaseController {
  static async listPurchases(req: Request, res: Response): Promise<void> {
    try {
      const { supplierId, status, isPosted, search, page, limit } = req.query;

      const result = await PurchaseService.listPurchaseOrders({
        supplierId: supplierId as string | undefined,
        status: status as string | undefined,
        isPosted: isPosted !== undefined ? isPosted === 'true' : undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });

      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to list purchase entries.',
      });
    }
  }

  static async getPurchaseById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const order = await PurchaseService.getPurchaseOrderById(id);
      res.json({
        success: true,
        data: order,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Purchase entry not found.',
      });
    }
  }

  static async createPurchase(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const validated = createPurchaseOrderSchema.parse(req.body);

      const created = await PurchaseService.createPurchaseOrder(userId, validated);
      res.status(201).json({
        success: true,
        message: `Purchase entry ${created.poNumber} created successfully.`,
        data: created,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to create purchase entry.',
      });
    }
  }

  static async updatePurchase(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const { id } = req.params;
      const validated = updatePurchaseOrderSchema.parse(req.body);

      const updated = await PurchaseService.updatePurchaseOrder(userId, id, validated);
      res.json({
        success: true,
        message: 'Purchase entry updated successfully.',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to update purchase entry.',
      });
    }
  }

  static async postToInventory(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const { id } = req.params;

      const result = await PurchaseService.postPurchaseToInventory(userId, id);
      res.json({
        success: true,
        message: `Purchase entry ${result.purchaseOrder.poNumber} posted to stock ledger successfully. Inventory updated.`,
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to post purchase to inventory ledger.',
      });
    }
  }
}
