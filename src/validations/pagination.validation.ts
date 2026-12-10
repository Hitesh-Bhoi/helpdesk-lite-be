import { z } from "zod";

const pageParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Page must be a positive integer")
  .transform(Number)
  .pipe(z.number().int().max(1_000_000, "Page is too large"));

const limitParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Limit must be a positive integer")
  .transform(Number)
  .pipe(z.number().int().max(100, "Limit cannot exceed 100"));

export const paginationQueryFields = {
  page: pageParamSchema.optional(),
  limit: limitParamSchema.optional(),
};

export const validatePaginationBounds = <T extends { page?: number; limit?: number }>(
  query: T,
  context: z.RefinementCtx,
) => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  if ((page - 1) * limit > 1_000_000) {
    context.addIssue({
      code: "custom",
      message: "Requested page offset is too large",
      path: ["page"],
    });
  }
};

export const paginationQuerySchema = z
  .object(paginationQueryFields)
  .strict()
  .superRefine(validatePaginationBounds);

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
