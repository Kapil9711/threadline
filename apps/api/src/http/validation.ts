import { Ajv2020, type AnySchemaObject } from 'ajv/dist/2020.js';
import { createRequire } from 'node:module';
import type { RequestHandler, Response } from 'express';
import { ApiError } from './errors.js';

const require = createRequire(import.meta.url);
const addFormats = require('ajv-formats') as (ajv: Ajv2020) => void;
export type Schema = AnySchemaObject;

export function schemaValidator(coerceTypes = false) {
  const validator = new Ajv2020({ allErrors: true, coerceTypes, strict: true });
  addFormats(validator);
  return validator;
}

const strict = schemaValidator();
const queryValidator = schemaValidator(true);

export const object = (properties: Record<string, Schema>, required = Object.keys(properties)): Schema => ({
  type: 'object', properties, required, additionalProperties: false,
});

export const uuid = { type: 'string', format: 'uuid' } satisfies Schema;
export const pageProperties = {
  page: { type: 'integer', minimum: 1, maximum: 100000, default: 1 },
  pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  q: { type: 'string', maxLength: 120 },
} satisfies Record<string, Schema>;

export const idParams = object({ id: uuid });

export function validate(source: 'body' | 'query' | 'params', schema: Schema): RequestHandler {
  const check = (source === 'query' ? queryValidator : strict).compile(schema);
  return (req, res, next) => {
    if (source === 'body' && !req.is('application/json')) {
      return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use an application/json request body.'));
    }
    const value: unknown = source === 'body' ? req.body : { ...req[source] };
    if (!check(value)) {
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Check the request fields.', check.errors?.map((error) => ({
        field: error.instancePath.slice(1).replaceAll('/', '.') || String(error.params.missingProperty ?? error.params.additionalProperty ?? source),
        message: error.message ?? 'Invalid value.',
      }))));
    }
    res.locals[source] = value;
    next();
  };
}

export function input<T>(res: Response, source: 'body' | 'query' | 'params'): T {
  return res.locals[source] as T;
}

export function idempotencyKey(value: string | undefined) {
  if (value !== undefined && !/^[A-Za-z0-9_-]{8,128}$/.test(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Check the request headers.', [
      { field: 'Idempotency-Key', message: 'Use 8 to 128 letters, digits, hyphens, or underscores.' },
    ]);
  }
  return value;
}
