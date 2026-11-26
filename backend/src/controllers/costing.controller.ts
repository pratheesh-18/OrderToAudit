import { Request, Response } from 'express';
import { z } from 'zod';
import { CostingService } from '../services/costing.service';

const updateOverheadsSchema = z.object({
  labourCost: z.number().nonnegative('Labour cost must be non-negative'),
  gasPowerCost: z.number().nonnegative('Gas & power cost must be non-negative'),
  otherOverheadCost: z.number().nonnegative('Other overhead cost must be non-negative').optional().default(0),
});

export class CostingController {
  static async getDashboard(_req: Request, res: Response): Promise<void> {
    try {
      const data = await CostingService.getCostingDashboard();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to compute product costing dashboard.',
      });
    }
  }

  static async updateRunOverheads(req: Request, res: Response): Promise<void> {
    try {
      const validated = updateOverheadsSchema.parse(req.body);
      const updated = await CostingService.updateRunOverheads(
        req.user!.id,
        req.params.runId,
        validated
      );
      res.json({
        success: true,
        message: `Overheads updated for ${updated.runNumber}. Cost per unit recalculated.`,
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to update overheads.',
      });
    }
  }
}
