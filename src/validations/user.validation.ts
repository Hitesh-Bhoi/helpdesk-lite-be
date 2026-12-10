import { z } from "zod";
import { UserRole } from "../types/types";
import {
  paginationQueryFields,
  validatePaginationBounds,
} from "./pagination.validation";

// Validation schemas for user-related inputs (updating user role and listing users).
export const userIdParamsSchema = z
  .object({ userId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid user ID") })
  .strict();

// Validation schema for updating user role, ensuring the role is one of the defined enum values.
export const updateUserRoleSchema = z
  .object({ role: z.enum(UserRole) })
  // Prevent mass assignment of other user fields through the role-management endpoint.
  .strict();

// Validation schema for listing users with pagination, ensuring valid page and limit values.
export const userListQuerySchema = z
  .object(paginationQueryFields)
  .strict()
  .superRefine(validatePaginationBounds);

// Export TypeScript types inferred from the Zod schemas for use in request validation and service layer.
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
