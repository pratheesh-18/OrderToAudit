import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../utils/apiResponse';

export const validateRequest = (schema: ZodSchema) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return sendError(
          res,
          error.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
          400,
          'Validation failed'
        );
      }
      return sendError(res, 'Invalid request data', 400);
    }
  };
};
