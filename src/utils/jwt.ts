import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export const createAccessToken = (userId: string): string =>
  jwt.sign({ sub: userId }, env.jwtSecret, {
    // Pin the signing algorithm so verification never accepts a token using another algorithm.
    algorithm: "HS256",
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });

export const verifyAccessToken = (token: string): string => {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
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
