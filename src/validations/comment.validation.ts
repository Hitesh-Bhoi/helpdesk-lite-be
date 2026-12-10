import { z } from "zod";
import { paginationQueryFields, validatePaginationBounds } from "./pagination.validation";

export const createCommentSchema = z
  .object({
    content: z.string().trim().min(1, "Comment content is required").max(5000),
  })
  .strict();

export const commentListQuerySchema = z
  .object(paginationQueryFields)
  .strict()
  .superRefine(validatePaginationBounds);

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type CommentListQuery = z.infer<typeof commentListQuerySchema>;
