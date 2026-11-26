import { Request, Response } from 'express';
import { InventoryService } from '../services/inventory.service';
import {
  createOpeningStockSchema,
  createStockAdjustmentSchema,
  inventoryFilterSchema,
} from '../validators/inventory.validator';

export class InventoryController {
  static async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const category = req.query.category as string | undefined;
      const lowStockOnly = req.query.lowStockOnly === 'true';

      const summary = await InventoryService.getStockSummary(category, lowStockOnly);
      res.json({
        success: true,
        data: summary,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch stock summary.',
      });
    }
  }

  static async getLedger(req: Request, res: Response): Promise<void> {
    try {
      const validatedFilters = inventoryFilterSchema.parse(req.query);
      const ledger = await InventoryService.getInventoryLedger(validatedFilters);
      res.json({
        success: true,
        data: ledger.data,
        pagination: ledger.pagination,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to fetch inventory ledger.',
      });
    }
  }

  static async recordOpeningStock(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const validated = createOpeningStockSchema.parse(req.body);

      const movement = await InventoryService.recordOpeningStock(userId, validated);
      res.status(201).json({
        success: true,
        message: 'Opening stock balance recorded successfully in stock ledger.',
        data: movement,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to record opening stock.',
      });
    }
  }

  static async recordStockAdjustment(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const validated = createStockAdjustmentSchema.parse(req.body);

      const movement = await InventoryService.recordStockAdjustment(userId, validated);
      res.status(201).json({
        success: true,
        message: 'Stock adjustment posted to inventory ledger successfully.',
        data: movement,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to execute stock adjustment.',
      });
    }
  }

  static async reconcileItem(req: Request, res: Response): Promise<void> {
    try {
      const { itemType, itemId } = req.params;
      if (itemType !== 'RAW_MATERIAL' && itemType !== 'PRODUCT') {
        res.status(400).json({ success: false, message: 'Invalid itemType. Must be RAW_MATERIAL or PRODUCT.' });
        return;
      }

      const reconciliation = await InventoryService.reconcileItemBalance(itemType, itemId);
      res.json({
        success: true,
        data: reconciliation,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to reconcile item balance against ledger.',
      });
    }
  }
}
