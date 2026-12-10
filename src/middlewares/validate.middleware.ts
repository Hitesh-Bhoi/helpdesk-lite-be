import type { RequestHandler } from "express";
import { z, type ZodType } from "zod";
import { ApiError } from "../utils/api-error";

export const validateBody = (schema: ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(new ApiError(400, result.error.issues[0]?.message ?? "Invalid request data"));
  }

  req.body = result.data;
  next();
};

export const validateEmptyBody: RequestHandler = validateBody(
  z.union([z.undefined(), z.object({}).strict()]),
);

export const validateParams = (schema: ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    return next(new ApiError(400, result.error.issues[0]?.message ?? "Invalid route parameters"));
  }

  next();
};

export const validateQuery = (schema: ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return next(new ApiError(400, result.error.issues[0]?.message ?? "Invalid query parameters"));
  }

  res.locals.validatedQuery = result.data;
  next();
};
