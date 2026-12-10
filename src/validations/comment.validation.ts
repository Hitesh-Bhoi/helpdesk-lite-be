import { z } from "zod";
import {
  paginationQueryFields,
  validatePaginationBounds,
} from "./pagination.validation";

// Validation schemas for comment-related inputs (creating a comment and listing comments).
export const createCommentSchema = z
  .object({
    content: z.string().trim().min(1, "Comment content is required").max(5000),
  })
  .strict();

// Validation schema for listing comments with pagination, ensuring valid page and limit values.
export const commentListQuerySchema = z
  .object(paginationQueryFields)
  .strict()
  .superRefine(validatePaginationBounds);

// Export TypeScript types inferred from the Zod schemas for use in request validation and service layer.
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type CommentListQuery = z.infer<typeof commentListQuerySchema>;
