import os from 'os';
import { checkDatabaseConnection } from '../config/db';

export class HealthService {
  static async getHealthStatus() {
    const memoryUsage = process.memoryUsage();
    const dbStatus = await checkDatabaseConnection();

    return {
      status: dbStatus.connected ? 'healthy' : 'degraded',
      service: 'Order-to-Audit Management Backend',
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      system: {
        platform: os.platform(),
        arch: os.arch(),
        nodeVersion: process.version,
        freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
        totalMemMB: Math.round(os.totalmem() / (1024 * 1024)),
      },
      process: {
        rssMB: Math.round(memoryUsage.rss / (1024 * 1024)),
        heapUsedMB: Math.round(memoryUsage.heapUsed / (1024 * 1024)),
        heapTotalMB: Math.round(memoryUsage.heapTotal / (1024 * 1024)),
      },
      database: {
        connected: dbStatus.connected,
        latencyMs: dbStatus.latencyMs,
        error: dbStatus.error,
      },
    };
  }

  static async getDatabaseHealth() {
    return await checkDatabaseConnection();
  }
}
