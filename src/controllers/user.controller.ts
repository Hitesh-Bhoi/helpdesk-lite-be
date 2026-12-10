import type { RequestHandler } from "express";
import { ApiError } from "../utils/api-error";
import * as userService from "../services/user.service";
import type { UpdateUserRoleInput, UserListQuery } from "../validations/user.validation";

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

export const updateRole: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const { role } = req.body as UpdateUserRoleInput;
  const user = await userService.updateUserRole(req.user.id, req.params.userId, role);
  res.status(200).json({ success: true, message: "User role updated successfully", data: { user } });
};
