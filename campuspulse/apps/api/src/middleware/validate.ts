import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export interface RequestValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export interface ValidatedRequestData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

function isSchemaObject(
  input: ZodType | RequestValidationSchemas,
): input is RequestValidationSchemas {
  return !('safeParse' in input);
}

/**
 * Validates incoming request body (when passed a Zod schema directly) or
 * any subset of `{ body, params, query }`.
 *
 * Parsed `body` replaces `req.body`. For Express 5 compatibility (where
 * `req.query` is a getter), parsed values are also placed in
 * `res.locals.validated`.
 */
export function validate(
  schema: ZodType | RequestValidationSchemas,
): RequestHandler {
  const schemas: RequestValidationSchemas = isSchemaObject(schema)
    ? schema
    : { body: schema };

  return (req, res, next) => {
    const validated: ValidatedRequestData = {};

    try {
      if (schemas.params) {
        validated.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        validated.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        req.body = parsedBody;
        validated.body = parsedBody;
      }

      res.locals.validated = validated;
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}
