import bcrypt from "bcrypt";
import "dotenv/config";

// Utility functions for hashing and comparing passwords using bcrypt.
export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS) || 10);

export const comparePassword = (
  password: string,
  passwordHash: string,
): Promise<boolean> => bcrypt.compare(password, passwordHash);
