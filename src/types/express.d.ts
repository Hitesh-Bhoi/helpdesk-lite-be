import type { UserRole } from "../utils/types";

declare global {
  namespace Express {
    interface Request {
      // User requests type
      user?: {
        id: string;
        name: string;
        email: string;
        role: UserRole;
        createdAt: Date;
        updatedAt: Date;
      };
    }
  }
}
export {};