import { Request, Response } from 'express';
import { ProductionService } from '../services/production.service';
import {
  createProductionRunSchema,
  productionFilterSchema,
} from '../validators/production.validator';

export class ProductionController {
  static async getBomRequirements(req: Request, res: Response): Promise<void> {
    try {
      const { productId } = req.params;
      const bomId = req.query.bomId as string | undefined;
      const batchMultiplier = req.query.batchMultiplier
        ? parseFloat(req.query.batchMultiplier as string)
        : 1;

      const data = await ProductionService.getBomRequirements(productId, bomId, batchMultiplier);
      res.json({
        success: true,
        data,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Failed to fetch BOM recipe requirements.',
      });
    }
  }

  static async listRuns(req: Request, res: Response): Promise<void> {
    try {
      const validatedFilters = productionFilterSchema.parse(req.query);
      const result = await ProductionService.listProductionRuns(validatedFilters);
      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to list production runs.',
      });
    }
  }

  static async getRunById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const run = await ProductionService.getProductionRunById(id);
      res.json({
        success: true,
        data: run,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Production run not found.',
      });
    }
  }

  static async createRun(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const validated = createProductionRunSchema.parse(req.body);

      const run = await ProductionService.createProductionRun(userId, validated);
      res.status(201).json({
        success: true,
        message: `Production run ${run.runNumber} completed successfully. Stock balances updated and posted to ledger.`,
        data: run,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to post production run.',
      });
    }
  }
}
