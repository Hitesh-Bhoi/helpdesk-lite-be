import { z } from "zod";
import { UserRole } from "../utils/types";
import { paginationQueryFields, validatePaginationBounds } from "./pagination.validation";

export const userIdParamsSchema = z
  .object({ userId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid user ID") })
  .strict();

export const updateUserRoleSchema = z
  .object({ role: z.enum(UserRole) })
  // Prevent mass assignment of other user fields through the role-management endpoint.
  .strict();

export const userListQuerySchema = z
  .object(paginationQueryFields)
  .strict()
  .superRefine(validatePaginationBounds);

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
