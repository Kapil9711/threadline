import type { ErrorRequestHandler } from 'express';

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: FieldError[],
  ) {
    super(message);
  }
}

export function notFound(message = 'Resource not found.') {
  return new ApiError(404, 'NOT_FOUND', message);
}

export function unauthorized() {
  return new ApiError(401, 'UNAUTHENTICATED', 'A valid session is required.');
}

export function errorHandler(log: (error: unknown) => void): ErrorRequestHandler {
  return (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    let result: ApiError;
    if (error instanceof ApiError) {
      result = error;
    } else if (error?.type === 'entity.parse.failed') {
      result = new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
    } else if (error?.type === 'entity.too.large') {
      result = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
    } else if (error?.status === 415) {
      result = new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use an application/json request body.');
    } else if (error?.status === 400 && error instanceof URIError) {
      result = new ApiError(400, 'VALIDATION_ERROR', 'The request path is invalid.');
    } else {
      log(error);
      result = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
    }
    if (result.status === 401) res.set('WWW-Authenticate', 'Bearer');
    res.status(result.status).json({
      error: { code: result.code, message: result.message, ...(result.fields ? { fields: result.fields } : {}) },
    });
  };
}
