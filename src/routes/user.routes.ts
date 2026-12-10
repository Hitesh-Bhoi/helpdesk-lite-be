import { Router } from "express";
import * as userController from "../controllers/user.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { authorizeRoles } from "../middlewares/authorize-roles.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware";
import { UserRole } from "../types/types";
import {
  updateUserRoleSchema,
  userIdParamsSchema,
  userListQuerySchema,
} from "../validations/user.validation";

const router = Router();

// Every user-management route requires authentication and administrator authorization.
router.use(authenticate, authorizeRoles(UserRole.ADMIN));
// User listing returns only safe fields and supports bounded pagination.
router.get("/", validateQuery(userListQuerySchema), userController.listUsers);
// Role changes validate both the target ID and requested role before the service transaction.
router.patch(
  "/:userId/role",
  validateParams(userIdParamsSchema),
  validateBody(updateUserRoleSchema),
  userController.updateUserRole,
);

export default router;
