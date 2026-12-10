import { Router } from "express";
import * as ticketController from "../controllers/ticket.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { authorizeRoles } from "../middlewares/authorize-roles.middleware";
import { validateBody, validateEmptyBody, validateParams, validateQuery } from "../middlewares/validate.middleware";
import { UserRole } from "../utils/types";
import { createCommentSchema } from "../validations/comment.validation";
import {
  createTicketSchema,
  ticketListQuerySchema,
  ticketIdParamsSchema,
  updateTicketStatusSchema,
} from "../validations/ticket.validation";
import { commentListQuerySchema } from "../validations/comment.validation";

const router = Router();

router.post(
  "/",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE),
  validateBody(createTicketSchema),
  ticketController.createTicket,
);
router.get(
  "/",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateQuery(ticketListQuerySchema),
  ticketController.listTickets,
);
router.get(
  "/:ticketId",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  ticketController.getTicket,
);
router.delete(
  "/:ticketId",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE),
  validateParams(ticketIdParamsSchema),
  ticketController.deleteTicket,
);
router.patch(
  "/:ticketId/assign",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateEmptyBody,
  ticketController.assignTicketToSelf,
);
router.patch(
  "/:ticketId/status",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateBody(updateTicketStatusSchema),
  ticketController.updateTicketStatus,
);
router.get(
  "/:ticketId/comments",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateQuery(commentListQuerySchema),
  ticketController.listTicketComments,
);
router.post(
  "/:ticketId/comments",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateBody(createCommentSchema),
  ticketController.createTicketComment,
);

export default router;
