import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { User } from "../models/user.model";
import { signupSchema } from "../validations/auth.validation";
import { UserRole } from "../utils/types";

const seedAdmin = async () => {
  const credentials = signupSchema.parse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  await connectDatabase();

  const existingUser = await User.findOne({ email: credentials.email }).select("role");
  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new Error("ADMIN_EMAIL belongs to a non-admin account; the seed will not promote it");
    }
    console.log("Administrator account already exists");
    return;
  }

  // User's pre-save hook hashes this password before the document is written.
  try {
    await User.create({ ...credentials, role: UserRole.ADMIN });
    console.log("Administrator account created");
  } catch (error) {
    const databaseError = error as { code?: number };
    if (databaseError.code !== 11000) throw error;

    const concurrentUser = await User.findOne({ email: credentials.email }).select("role");
    if (concurrentUser?.role === UserRole.ADMIN) {
      console.log("Administrator account already exists");
      return;
    }
    throw new Error("ADMIN_EMAIL belongs to a non-admin account; the seed will not promote it");
  }
};

seedAdmin()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Admin seed failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
