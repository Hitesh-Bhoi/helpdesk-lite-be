import jwt, { type SignOptions } from "jsonwebtoken";
import "dotenv/config";

// Utility functions for creating and verifying JWT access tokens.
export const createAccessToken = (userId: string): string =>
  jwt.sign({ sub: userId }, process.env.JWT_SECRET || "development-secret", {
    // Pin the signing algorithm so verification never accepts a token using another algorithm.
    algorithm: "HS256",
    expiresIn: (process.env.JWT_EXPIRES_IN || "1h") as SignOptions["expiresIn"],
  });

// Verify the access token and return the user ID from the token's subject claim.
export const verifyAccessToken = (token: string): string => {
  const payload = jwt.verify(
    token,
    process.env.JWT_SECRET || "development-secret",
    { algorithms: ["HS256"] },
  );
  // Reject correctly signed tokens without an expiry as well as tokens with an invalid subject.
  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    !Number.isFinite(payload.exp)
  ) {
    throw new jwt.JsonWebTokenError("Invalid token payload");
  }
  return payload.sub;
};
