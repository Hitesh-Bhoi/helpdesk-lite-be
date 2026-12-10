import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { User } from "../models/user.model";
import { signupSchema } from "../validations/auth.validation";
import { UserRole } from "../types/types";

const seedAdmin = async () => {
  // Reuse the signup schema so seeded credentials follow the same validation rules as normal accounts.
  const credentials = signupSchema.parse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  await connectDatabase();

  // An existing admin is a successful no-op; an existing non-admin is never promoted automatically.
  const existingUser = await User.findOne({ email: credentials.email }).select(
    "role",
  );
  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new Error(
        "ADMIN_EMAIL belongs to a non-admin account; the seed will not promote it",
      );
    }
    console.log("Administrator account already exists");
    return;
  }

  // User's pre-save hook hashes this password before the document is written.
  try {
    await User.create({ ...credentials, role: UserRole.ADMIN });
    console.log("Administrator account created");
  } catch (error) {
    // A concurrent seed may win the unique-email race; accept it only if it created an admin.
    const databaseError = error as { code?: number };
    if (databaseError.code !== 11000) throw error;

    const concurrentUser = await User.findOne({
      email: credentials.email,
    }).select("role");
    if (concurrentUser?.role === UserRole.ADMIN) {
      console.log("Administrator account already exists");
      return;
    }
    throw new Error(
      "ADMIN_EMAIL belongs to a non-admin account; the seed will not promote it",
    );
  }
};

seedAdmin()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Admin seed failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Seed scripts must close the database connection so the process can exit cleanly.
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
