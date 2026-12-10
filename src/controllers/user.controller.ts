import type { RequestHandler } from "express";
import { ApiError } from "../utils/api-error";
import * as userService from "../services/user.service";
import type {
  UpdateUserRoleInput,
  UserListQuery,
} from "../validations/user.validation";

// User controllers expose admin-only operations; role and last-admin rules belong to the service.
export const listUsers: RequestHandler = async (_req, res) => {
  const query = res.locals.validatedQuery as UserListQuery;
  const result = await userService.listUsers(query);
  res.status(200).json({
    success: true,
    message: "Users retrieved successfully",
    data: result.users,
    pagination: result.pagination,
  });
};

export const updateUserRole: RequestHandler = async (req, res, next) => {
  // The service rechecks admin access and performs the role change transactionally.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const { role } = req.body as UpdateUserRoleInput;
  const userId = req.params.userId;
  if (typeof userId !== "string")
    return next(new ApiError(400, "Invalid user ID"));
  const user = await userService.updateUserRole(req.user.id, userId, role);
  res
    .status(200)
    .json({
      success: true,
      message: "User role updated successfully",
      data: { user },
    });
};
