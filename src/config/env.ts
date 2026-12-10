import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV ?? "development";
if (!["development", "test", "production"].includes(nodeEnv)) {
  throw new Error("NODE_ENV must be development, test, or production");
}

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const jwtSecret = required("JWT_SECRET");
// Enforce a non-placeholder secret at startup instead of allowing a known sample value to sign tokens.
if (
  jwtSecret.length < 32 ||
  jwtSecret === "replace-with-a-random-secret-at-least-32-characters-long"
) {
  throw new Error("JWT_SECRET must be a strong random value of at least 32 characters");
}

const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? "1h";
// Validate the duration before the first login so bad configuration fails during startup.
if (!/^[1-9]\d*(s|m|h|d|w|y)$/.test(jwtExpiresIn)) {
  throw new Error("JWT_EXPIRES_IN must be a positive duration such as 15m, 1h, or 7d");
}

const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS ?? 12);
if (!Number.isInteger(saltRounds) || saltRounds < 10 || saltRounds > 14) {
  throw new Error("BCRYPT_SALT_ROUNDS must be an integer between 10 and 14");
}

const corsOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (corsOrigins.length === 0) {
  throw new Error("CORS_ORIGIN must contain at least one allowed origin");
}

export const env = {
  nodeEnv,
  port,
  mongodbUri: required("MONGODB_URI"),
  jwtSecret,
  jwtExpiresIn,
  bcryptSaltRounds: saltRounds,
  corsOrigins,
};
