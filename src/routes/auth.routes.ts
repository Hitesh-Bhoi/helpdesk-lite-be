import { Router } from "express";
import { authRateLimiter } from "../middlewares/auth-rate-limit.middleware";
import * as authController from "../controllers/auth.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { loginSchema, signupSchema } from "../validations/auth.validation";

const router = Router();

// Public auth endpoints are rate-limited and validate input before controllers run.
router.post(
  "/signup",
  authRateLimiter,
  validateBody(signupSchema),
  authController.signup,
);
router.post(
  "/login",
  authRateLimiter,
  validateBody(loginSchema),
  authController.login,
);
// Profile access requires a verified bearer token and the current database user.
router.get("/me", authenticate, authController.getCurrentUser);

export default router;
