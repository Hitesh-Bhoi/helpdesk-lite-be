import { z } from "zod";
import { TicketPriority, TicketStatus } from "../constants/ticket";
import { paginationQueryFields, validatePaginationBounds } from "./pagination.validation";

export const createTicketSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters long").max(160),
    description: z.string().trim().min(1, "Description is required").max(5000),
    priority: z.enum(TicketPriority).default(TicketPriority.MEDIUM),
  })
  // Reject protected fields such as requester, assignee, and status rather than silently ignoring them.
  .strict();

export const ticketIdParamsSchema = z
  .object({
    ticketId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid ticket ID"),
  })
  .strict();

export const updateTicketStatusSchema = z
  .object({
    status: z.enum(TicketStatus),
  })
  .strict();

export const ticketListQuerySchema = z
  .object({
    ...paginationQueryFields,
    search: z.string().trim().min(1).max(100).optional(),
    status: z.enum(TicketStatus).optional(),
    priority: z.enum(TicketPriority).optional(),
    assignedToMe: z.enum(["true", "false"]).optional(),
    sortBy: z.enum(["createdAt", "updatedAt"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  })
  .strict()
  .superRefine(validatePaginationBounds);

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>;
