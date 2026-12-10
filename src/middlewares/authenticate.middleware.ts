import type { RequestHandler } from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model";
import { ApiError } from "../utils/api-error";
import { verifyAccessToken } from "../utils/jwt";

export const authenticate: RequestHandler = async (req, _res, next) => {
  const authorization = req.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) return next(new ApiError(401, "Authentication required"));

  try {
    const userId = verifyAccessToken(match[1]);
    if (!mongoose.isValidObjectId(userId))
      return next(new ApiError(401, "Invalid access token"));

    // Read the user on each request so deleted accounts and role changes take effect immediately.
    const user = await User.findById(userId);
    if (!user) return next(new ApiError(401, "Authentication required"));

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new ApiError(401, "Invalid or expired access token"));
    }
    return next(error);
  }
};
