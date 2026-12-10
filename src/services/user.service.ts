import mongoose from "mongoose";
import { ApiError } from "../utils/api-error";
import { User } from "../models/user.model";
import { UserRole } from "../types/types";
import type {
  UpdateUserRoleInput,
  UserListQuery,
} from "../validations/user.validation";
import { getPaginationMetadata } from "../utils/pagination";

export const listUsers = async (query: UserListQuery) => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const skip = (page - 1) * limit;
  const [users, totalRecords] = await Promise.all([
    // Select only public profile fields; password hashes never enter the response path.
    User.find()
      .select("name email role createdAt updatedAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(),
  ]);
  return {
    users,
    pagination: getPaginationMetadata(page, limit, totalRecords),
  };
};

export const updateUserRole = async (
  actorId: string,
  targetId: string,
  requestedRole: UpdateUserRoleInput["role"],
) => {
  const session = await mongoose.startSession();
  let updatedUser: Awaited<ReturnType<typeof User.findById>> | null = null;

  try {
    await session.withTransaction(async () => {
      // Write to one admin document to serialize role changes across concurrent requests.
      const lock = await User.findOneAndUpdate(
        { role: UserRole.ADMIN },
        { $inc: { __v: 1 } },
        { session, returnDocument: "after" },
      )
        .sort({ _id: 1 })
        .select("_id");

      if (!lock)
        throw new ApiError(409, "No administrator account is available");

      const actor = await User.findById(actorId)
        .select("role")
        .session(session);
      // Recheck the actor inside the transaction so a stale request cannot change roles after demotion.
      if (!actor || actor.role !== UserRole.ADMIN) {
        throw new ApiError(403, "Administrator access is required");
      }

      const target = await User.findById(targetId)
        .select("role")
        .session(session);
      if (!target) throw new ApiError(404, "User not found");

      if (target.role === UserRole.ADMIN && requestedRole !== UserRole.ADMIN) {
        // Keep at least one administrator even when multiple role changes arrive concurrently.
        const administratorCount = await User.countDocuments({
          role: UserRole.ADMIN,
        }).session(session);
        if (administratorCount <= 1) {
          throw new ApiError(409, "The last administrator cannot be removed");
        }
      }

      updatedUser = await User.findByIdAndUpdate(
        targetId,
        { $set: { role: requestedRole } },
        { returnDocument: "after", runValidators: true, session },
      ).select("name email role createdAt updatedAt");
    });
  } finally {
    await session.endSession();
  }

  if (!updatedUser) throw new ApiError(404, "User not found");
  return updatedUser;
};
