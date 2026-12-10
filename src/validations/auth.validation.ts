import { z } from "zod";

// Validation schemas for user authentication inputs (signup and login).
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  // bcrypt processes at most 72 bytes, so validate UTF-8 byte length before hashing.
  .refine((password) => new TextEncoder().encode(password).length <= 72, {
    message: "Password must be no more than 72 bytes",
  })
  .refine(
    (password) =>
      /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password),
    {
      message:
        "Password must include a lowercase letter, an uppercase letter, and a number",
    },
  );

// Signup schema requires name, email, and password with specific validation rules.
export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters long")
      .max(100),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: passwordSchema,
  })
  .strict();

// Login schema requires email and password with specific validation rules.
export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: z
      .string()
      .min(1, "Password is required")
      .refine((password) => new TextEncoder().encode(password).length <= 72, {
        message: "Password must be no more than 72 bytes",
      }),
  })
  .strict();

// Export TypeScript types inferred from the Zod schemas for use in request validation and service layer.
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
