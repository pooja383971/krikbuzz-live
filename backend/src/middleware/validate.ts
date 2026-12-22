import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from '../lib/errors';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const messages = result.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`);
      return next(new AppError(400, messages.join('; '), 'VALIDATION_ERROR', result.error.flatten()));
    }
    req.body = result.data;
    return next();
  };
}
