import type { RequestHandler } from "express";
import * as ticketService from "../services/ticket.service";
import { ApiError } from "../utils/api-error";
import type { CommentListQuery, CreateCommentInput } from "../validations/comment.validation";
import type { CreateTicketInput, TicketListQuery, UpdateTicketStatusInput } from "../validations/ticket.validation";

export const createTicket: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.createTicket(req.user.id, req.body as CreateTicketInput);
  res.status(201).json({ success: true, message: "Ticket created successfully", data: { ticket } });
};

export const listTickets: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const query = res.locals.validatedQuery as TicketListQuery;
  const result = await ticketService.listTickets(req.user.id, req.user.role, query);
  res.status(200).json({
    success: true,
    message: "Tickets retrieved successfully",
    data: result.tickets,
    pagination: result.pagination,
  });
};

export const getTicket: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.getTicket(req.params.ticketId, req.user.id, req.user.role);
  res.status(200).json({ success: true, message: "Ticket retrieved successfully", data: { ticket } });
};

export const deleteTicket: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  await ticketService.deleteOwnOpenTicket(req.params.ticketId, req.user.id);
  res.status(200).json({ success: true, message: "Ticket deleted successfully" });
};

export const assignTicketToSelf: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const ticket = await ticketService.assignTicketToSelf(req.params.ticketId, req.user.id);
  res.status(200).json({ success: true, message: "Ticket assigned successfully", data: { ticket } });
};

export const updateTicketStatus: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const { status } = req.body as UpdateTicketStatusInput;
  const ticket = await ticketService.updateTicketStatus(req.params.ticketId, status);
  res.status(200).json({ success: true, message: "Ticket status updated successfully", data: { ticket } });
};

export const listTicketComments: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const query = res.locals.validatedQuery as CommentListQuery;
  const result = await ticketService.listTicketComments(req.params.ticketId, req.user.id, req.user.role, query);
  res.status(200).json({
    success: true,
    message: "Comments retrieved successfully",
    data: result.comments,
    pagination: result.pagination,
  });
};

export const createTicketComment: RequestHandler = async (req, res, next) => {
  if (!req.user) return next(new ApiError(401, "Authentication required"));
  const comment = await ticketService.createTicketComment(
    req.params.ticketId,
    req.user.id,
    req.user.role,
    req.body as CreateCommentInput,
  );
  res.status(201).json({ success: true, message: "Comment created successfully", data: { comment } });
};
