import { Router } from "express";
import { authRateLimiter } from "../middlewares/auth-rate-limit.middleware";
import * as authController from "../controllers/auth.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { loginSchema, signupSchema } from "../validations/auth.validation";

const router = Router();

router.post("/signup", authRateLimiter, validateBody(signupSchema), authController.signup);
router.post("/login", authRateLimiter, validateBody(loginSchema), authController.login);
router.get("/me", authenticate, authController.getCurrentUser);

export default router;
