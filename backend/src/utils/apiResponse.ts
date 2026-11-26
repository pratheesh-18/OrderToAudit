import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string | any;
  timestamp: string;
}

export function sendSuccess<T>(
  res: Response,
  data?: T,
  message: string = 'Operation successful',
  statusCode: number = 200
): Response {
  const response: ApiResponse<T> = {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(response);
}

export function sendError(
  res: Response,
  error: string | any = 'An error occurred',
  statusCode: number = 500,
  message: string = 'Request failed'
): Response {
  const response: ApiResponse = {
    success: false,
    message,
    error: typeof error === 'string' ? error : error?.message || 'Internal Server Error',
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(response);
}
