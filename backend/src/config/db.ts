import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

declare global {
  // allow global `var` declarations across hot reloads in dev
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma =
  global.__prisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['error', 'warn']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}

export async function checkDatabaseConnection(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - start;
    logger.info(`Database connected successfully (${latencyMs}ms)`);
    return { connected: true, latencyMs };
  } catch (err: any) {
    logger.error('Database connection failed:', err.message || err);
    return { connected: false, error: err.message || 'Unknown database error' };
  }
}
