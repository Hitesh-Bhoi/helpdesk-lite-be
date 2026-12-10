import type { RequestHandler } from "express";
import * as authService from "../services/auth.service";
import { ApiError } from "../utils/api-error";
import type { LoginInput, SignupInput } from "../validations/auth.validation";

export const signup: RequestHandler = async (req, res) => {
  const user = await authService.signup(req.body as SignupInput);
  res.status(201).json({ success: true, message: "Account created successfully", data: { user } });
};

export const login: RequestHandler = async (req, res) => {
  const result = await authService.login(req.body as LoginInput);
  res.status(200).json({ success: true, message: "Login successful", data: result });
};

export const getCurrentUser: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  res.status(200).json({ success: true, message: "Profile retrieved successfully", data: { user: req.user } });
};
