import mongoose, { type HydratedDocument } from "mongoose";
import { UserRole } from "../types/types";
import { hashPassword } from "../utils/password";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const userSchema = new mongoose.Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      // Password hashes are loaded only explicitly for login and are never serialized by default.
      type: String,
      required: true,
      select: false,
    },
    role: {
      // Public registration relies on this employee default; elevated roles are assigned by admins.
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.EMPLOYEE,
      required: true,
    },
  },
  {
    // Mongoose manages createdAt and updatedAt for auditability.
    timestamps: true,
    toJSON: {
      transform: (_document, result) => {
        delete (result as Partial<IUser>).password;
        return result;
      },
    },
    toObject: {
      transform: (_document, result) => {
        delete (result as Partial<IUser>).password;
        return result;
      },
    },
  },
);

userSchema.pre("save", async function (this: UserDocument) {
  // Hash only changed passwords so ordinary profile/role saves cannot re-hash stored hashes.
  if (!this.isModified("password")) return;
  this.password = await hashPassword(this.password);
});

userSchema.index({ role: 1, _id: 1 });
// Supports admin role checks and paginated user listings.
userSchema.index({ createdAt: -1, _id: -1 });

export const User =
  (mongoose.models.User as mongoose.Model<IUser> | undefined) ??
  mongoose.model<IUser>("User", userSchema);
