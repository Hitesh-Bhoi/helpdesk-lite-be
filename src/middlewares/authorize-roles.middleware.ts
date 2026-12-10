import type { RequestHandler } from "express";
import { ApiError } from "../utils/api-error";
import { UserRole } from "../types/types";

type RoleValue = UserRole | `${UserRole}`;

/**
 * Allows access only when authentication has attached a user whose current
 * database role is explicitly included in the allowed roles.
 */
export const authorizeRoles =
  (...allowedRoles: RoleValue[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, "You do not have permission to perform this action"),
      );
    }

    return next();
  };
