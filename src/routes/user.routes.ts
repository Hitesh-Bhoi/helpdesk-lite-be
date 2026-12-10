import { Router } from "express";
import * as userController from "../controllers/user.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { authorizeRoles } from "../middlewares/authorize-roles.middleware";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.middleware";
import { UserRole } from "../utils/types";
import { updateUserRoleSchema, userIdParamsSchema, userListQuerySchema } from "../validations/user.validation";

const router = Router();

router.use(authenticate, authorizeRoles(UserRole.ADMIN));
router.get("/", validateQuery(userListQuerySchema), userController.listUsers);
router.patch(
  "/:userId/role",
  validateParams(userIdParamsSchema),
  validateBody(updateUserRoleSchema),
  userController.updateUserRole,
);

export default router;
