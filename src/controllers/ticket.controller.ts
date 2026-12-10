import type { NextFunction, Request, RequestHandler, Response } from "express";
import * as ticketService from "../services/ticket.service";
import { ApiError } from "../utils/api-error";
import type {
  CommentListQuery,
  CreateCommentInput,
} from "../validations/comment.validation";
import type {
  CreateTicketInput,
  TicketListQuery,
  UpdateTicketStatusInput,
} from "../validations/ticket.validation";

const getRequiredRouteParam = (req: Request, name: string): string => {
  // Express 5 types decoded params as string|string[]; routes validate these params before dispatch.
  const value = req.params[name];
  if (typeof value !== "string") throw new ApiError(400, `Invalid ${name}`);
  return value;
};

// Ticket controllers translate validated HTTP input into service calls; business rules remain in the service layer.
export const createTicket: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.createTicket(
    req.user.id,
    req.body as CreateTicketInput,
  );
  res
    .status(201)
    .json({
      success: true,
      message: "Ticket created successfully",
      data: { ticket },
    });
};

export const listTickets: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // Query validation runs before this handler and stores parsed values in res.locals.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const query = res.locals.validatedQuery as TicketListQuery;
  const result = await ticketService.listTickets(
    req.user.id,
    req.user.role,
    query,
  );
  res.status(200).json({
    success: true,
    message: "Tickets retrieved successfully",
    data: result.tickets,
    pagination: result.pagination,
  });
};

export const getTicket: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.getTicket(
    getRequiredRouteParam(req, "ticketId"),
    req.user.id,
    req.user.role,
  );
  res
    .status(200)
    .json({
      success: true,
      message: "Ticket retrieved successfully",
      data: { ticket },
    });
};

export const deleteTicket: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // The service atomically checks ownership/open status and removes related comments.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  await ticketService.deleteOwnOpenTicket(
    getRequiredRouteParam(req, "ticketId"),
    req.user.id,
  );
  res
    .status(200)
    .json({ success: true, message: "Ticket deleted successfully" });
};

export const assignTicketToSelf: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // The authenticated user is always the assignee; request bodies cannot select another user.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.assignTicketToSelf(
    getRequiredRouteParam(req, "ticketId"),
    req.user.id,
  );
  res
    .status(200)
    .json({
      success: true,
      message: "Ticket assigned successfully",
      data: { ticket },
    });
};

export const updateTicketStatus: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // Role middleware and the service enforce the allowed ticket lifecycle transitions.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const { status } = req.body as UpdateTicketStatusInput;
  const ticket = await ticketService.updateTicketStatus(
    getRequiredRouteParam(req, "ticketId"),
    status,
  );
  res
    .status(200)
    .json({
      success: true,
      message: "Ticket status updated successfully",
      data: { ticket },
    });
};

export const listTicketComments: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // The parent ticket is authorized before comments are queried.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const query = res.locals.validatedQuery as CommentListQuery;
  const result = await ticketService.listTicketComments(
    getRequiredRouteParam(req, "ticketId"),
    req.user.id,
    req.user.role,
    query,
  );
  res.status(200).json({
    success: true,
    message: "Comments retrieved successfully",
    data: result.comments,
    pagination: result.pagination,
  });
};

export const createTicketComment: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // The service derives the author from req.user and accepts only validated content.
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const comment = await ticketService.createTicketComment(
    getRequiredRouteParam(req, "ticketId"),
    req.user.id,
    req.user.role,
    req.body as CreateCommentInput,
  );
  res
    .status(201)
    .json({
      success: true,
      message: "Comment created successfully",
      data: { comment },
    });
};
