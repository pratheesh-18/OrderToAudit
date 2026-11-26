import { Request, Response } from 'express';
import { HealthService } from '../services/health.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class HealthController {
  static async getHealth(req: Request, res: Response) {
    try {
      const healthData = await HealthService.getHealthStatus();
      const statusCode = healthData.status === 'healthy' ? 200 : 503;
      return sendSuccess(res, healthData, 'Health check passed', statusCode);
    } catch (error: any) {
      return sendError(res, error.message || 'Health check failed', 500);
    }
  }

  static async getDbHealth(req: Request, res: Response) {
    try {
      const dbStatus = await HealthService.getDatabaseHealth();
      if (dbStatus.connected) {
        return sendSuccess(res, dbStatus, 'PostgreSQL database connected');
      } else {
        return sendError(res, dbStatus.error || 'Database connection error', 503);
      }
    } catch (error: any) {
      return sendError(res, error.message || 'Database health check failed', 500);
    }
  }
}
