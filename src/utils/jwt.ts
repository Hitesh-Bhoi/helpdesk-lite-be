import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export const createAccessToken = (userId: string): string =>
  jwt.sign({ sub: userId }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });

export const verifyAccessToken = (token: string): string => {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    !Number.isFinite(payload.exp)
  ) {
    throw new jwt.JsonWebTokenError("Invalid token payload");
  }
  return payload.sub;
};
