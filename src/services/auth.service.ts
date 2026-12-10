import { User } from "../models/user.model";
import type { LoginInput, SignupInput } from "../validations/auth.validation";
import { comparePassword } from "../utils/password";
import { createAccessToken } from "../utils/jwt";
import { ApiError } from "../utils/api-error";

const toSafeUser = (user: {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

// Public signup deliberately omits role input so every new account starts as an employee.
export const signup = async (input: SignupInput) => {
  const existingUser = await User.exists({ email: input.email });
  if (existingUser)
    throw new ApiError(409, "An account with this email already exists");

  // Role is deliberately omitted so public registration always uses the employee default.
  const user = await User.create({
    name: input.name,
    email: input.email,
    password: input.password,
  });
  return toSafeUser(user);
};

export const login = async (input: LoginInput) => {
  // Password is selected explicitly only for comparison and is never included in the returned profile.
  const user = await User.findOne({ email: input.email }).select("+password");
  if (!user || !(await comparePassword(input.password, user.password))) {
    throw new ApiError(401, "Invalid email or password");
  }

  return {
    accessToken: createAccessToken(user.id),
    user: toSafeUser(user),
  };
};
