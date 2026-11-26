import { createApp } from './app';
import { config } from './config/environment';
import { checkDatabaseConnection, prisma } from './config/db';
import { logger } from './utils/logger';

async function startServer() {
  const app = createApp();

  logger.info(`Starting Order-to-Audit Management Server...`);
  logger.info(`Environment: ${config.env}`);

  // Test database connection on startup
  const dbStatus = await checkDatabaseConnection();
  if (dbStatus.connected) {
    logger.info(`Prisma connected to PostgreSQL successfully on localhost:5432`);
  } else {
    logger.warn(`Initial database connection attempt: ${dbStatus.error}`);
  }

  const server = app.listen(config.port, () => {
    logger.info(`Server listening on port ${config.port} (http://localhost:${config.port})`);
    logger.info(`Health check available at http://localhost:${config.port}/api/health`);
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      logger.info('HTTP server closed.');
      await prisma.$disconnect();
      logger.info('Prisma disconnected.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.error('Fatal error starting server:', err);
  process.exit(1);
});
