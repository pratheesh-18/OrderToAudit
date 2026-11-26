import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes';
import { errorHandler } from './middleware/error.middleware';
import { notFoundHandler } from './middleware/notFound.middleware';
import { config } from './config/environment';

export function createApp(): Application {
  const app: Application = express();

  // Basic security and parsing middlewares
  app.use(helmet());
  app.use(
    cors({
      origin: [config.clientUrl, 'http://localhost:5173', 'http://localhost:3000'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  if (config.isDev) {
    app.use(morgan('dev'));
  } else {
    app.use(morgan('combined'));
  }

  // API Routes mounted under /api
  app.use('/api', routes);

  // Direct root health endpoint for convenience
  app.get('/health', (req, res) => {
    res.redirect('/api/health');
  });

  // Not Found & Error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
