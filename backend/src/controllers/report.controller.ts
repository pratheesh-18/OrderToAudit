import { Request, Response } from 'express';
import { ReportService, ReportFilter } from '../services/report.service';

function extractFilters(query: any): ReportFilter {
  return {
    startDate: query.startDate as string | undefined,
    endDate: query.endDate as string | undefined,
    customerId: query.customerId as string | undefined,
    productId: query.productId as string | undefined,
    status: query.status as string | undefined,
    category: query.category as string | undefined,
  };
}

export class ReportController {
  static async getOwnerDashboard(_req: Request, res: Response): Promise<void> {
    try {
      const data = await ReportService.getOwnerDashboard();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to load owner dashboard.',
      });
    }
  }

  static async getReport(req: Request, res: Response): Promise<void> {
    try {
      const filters = extractFilters(req.query);
      const report = await ReportService.generateReport(req.params.reportKey, filters);
      res.json({ success: true, data: report });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to generate report.',
      });
    }
  }

  static async exportReport(req: Request, res: Response): Promise<void> {
    try {
      const format = ((req.query.format as string) || 'csv').toLowerCase();
      if (format !== 'csv' && format !== 'xlsx' && format !== 'pdf') {
        res.status(400).json({ success: false, message: 'Format must be csv, xlsx, or pdf.' });
        return;
      }
      const filters = extractFilters(req.query);
      const result = await ReportService.exportReport(req.params.reportKey, filters, format);
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.send(result.buffer);
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to export report.',
      });
    }
  }
}
