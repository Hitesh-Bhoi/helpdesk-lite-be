import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import { ApiError } from "../utils/api-error";
import "dotenv/config";

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new ApiError(404, "Route not found"));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: error.issues[0]?.message ?? "Invalid request data",
    });
    return;
  }

  if (error instanceof jwt.TokenExpiredError) {
    res
      .status(401)
      .json({ success: false, message: "Access token has expired" });
    return;
  }
  if (error instanceof jwt.JsonWebTokenError) {
    res.status(401).json({ success: false, message: "Invalid access token" });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ success: false, message: "Invalid request data" });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res
      .status(400)
      .json({ success: false, message: "Invalid resource identifier" });
    return;
  }
  if (error instanceof mongoose.Error.VersionError) {
    res
      .status(409)
      .json({
        success: false,
        message: "The resource was changed by another request",
      });
    return;
  }

  const requestError = error as {
    code?: number | string;
    status?: number;
    statusCode?: number;
    type?: string;
    message?: string;
  };
  if (
    requestError?.type === "entity.too.large" ||
    requestError?.status === 413 ||
    requestError?.statusCode === 413
  ) {
    res
      .status(413)
      .json({ success: false, message: "Request payload is too large" });
    return;
  }
  if (
    requestError?.type === "entity.parse.failed" ||
    requestError?.status === 400 ||
    requestError?.statusCode === 400
  ) {
    res.status(400).json({ success: false, message: "Malformed request" });
    return;
  }
  if (requestError?.message === "Origin is not allowed by CORS") {
    res.status(403).json({ success: false, message: "Origin is not allowed" });
    return;
  }

  if (requestError?.code === 11000) {
    res
      .status(409)
      .json({
        success: false,
        message: "A record with this value already exists",
      });
    return;
  }
  if (requestError?.code === 112 || requestError?.code === 251) {
    res
      .status(409)
      .json({
        success: false,
        message: "The resource changed concurrently; retry the request",
      });
    return;
  }

  // Keep internal errors out of client responses; details may contain database information.
  if ((process.env.NODE_ENV || "development") !== "production") {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    const errorCode =
      typeof requestError?.code === "string" ||
      typeof requestError?.code === "number"
        ? requestError.code
        : undefined;
    console.error("Unhandled API error", { name: errorName, code: errorCode });
  }
  res.status(500).json({ success: false, message: "Internal server error" });
};
