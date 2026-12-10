import { Router } from "express";
import * as ticketController from "../controllers/ticket.controller";
import { authenticate } from "../middlewares/authenticate.middleware";
import { authorizeRoles } from "../middlewares/authorize-roles.middleware";
import {
  validateBody,
  validateEmptyBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware";
import { UserRole } from "../types/types";
import { createCommentSchema } from "../validations/comment.validation";
import {
  createTicketSchema,
  ticketListQuerySchema,
  ticketIdParamsSchema,
  updateTicketStatusSchema,
} from "../validations/ticket.validation";
import { commentListQuerySchema } from "../validations/comment.validation";

const router = Router();

// Only employees may create tickets; requester identity comes from authenticate.
router.post(
  "/",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE),
  validateBody(createTicketSchema),
  ticketController.createTicket,
);
// Listing scope is enforced in the service: employees see their own tickets, agents/admins see all.
router.get(
  "/",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateQuery(ticketListQuerySchema),
  ticketController.listTickets,
);
// Resource access is checked after validating the ticket ObjectId.
router.get(
  "/:ticketId",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  ticketController.getTicket,
);
// The service atomically limits deletion to the caller's own open tickets.
router.delete(
  "/:ticketId",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE),
  validateParams(ticketIdParamsSchema),
  ticketController.deleteTicket,
);
// Agents and admins can claim only themselves; the empty-body validator blocks assignee injection.
router.patch(
  "/:ticketId/assign",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateEmptyBody,
  ticketController.assignTicketToSelf,
);
// Agents and admins may advance the ticket through its allowed status lifecycle.
router.patch(
  "/:ticketId/status",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateBody(updateTicketStatusSchema),
  ticketController.updateTicketStatus,
);
// Comment reads require access to the parent ticket before pagination is applied.
router.get(
  "/:ticketId/comments",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateQuery(commentListQuerySchema),
  ticketController.listTicketComments,
);
// Comment authorship is derived from the authenticated user, with content validated at the boundary.
router.post(
  "/:ticketId/comments",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE, UserRole.AGENT, UserRole.ADMIN),
  validateParams(ticketIdParamsSchema),
  validateBody(createCommentSchema),
  ticketController.createTicketComment,
);

export default router;
