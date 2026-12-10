import { TicketPriority, TicketStatus } from "../types/ticket";
import mongoose from "mongoose";
import { Comment } from "../models/comment.model";
import { Ticket, type ITicket } from "../models/ticket.model";
import { ApiError } from "../utils/api-error";
import { UserRole } from "../types/types";
import type { CreateCommentInput } from "../validations/comment.validation";
import type { CommentListQuery } from "../validations/comment.validation";
import type {
  CreateTicketInput,
  TicketListQuery,
  UpdateTicketStatusInput,
} from "../validations/ticket.validation";
import { getPaginationMetadata } from "../utils/pagination";

export const createTicket = async (
  requesterId: string,
  input: CreateTicketInput,
) =>
  // Requester identity comes from the verified token, not from client input.
  Ticket.create({
    title: input.title,
    description: input.description,
    priority: input.priority ?? TicketPriority.MEDIUM,
    requester: requesterId,
  });

export const listTickets = async (
  userId: string,
  role: UserRole,
  query: TicketListQuery,
) => {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const filter: mongoose.QueryFilter<ITicket> = {};

  // Scope employee queries in MongoDB itself to prevent cross-user ticket disclosure.
  if (role === UserRole.EMPLOYEE) {
    filter.requester = new mongoose.Types.ObjectId(userId);
  }
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.search) filter.$text = { $search: query.search };
  if (query.assignedToMe === "true") {
    if (role === UserRole.EMPLOYEE)
      throw new ApiError(403, "Employees cannot view agent assignment lists");
    filter.assignee = new mongoose.Types.ObjectId(userId);
  }

  const direction = query.sortOrder === "asc" ? 1 : -1;
  const sortField = query.sortBy ?? "createdAt";
  const skip = (page - 1) * limit;
  const [tickets, totalRecords] = await Promise.all([
    // lean() keeps list reads lightweight because these results are not mutated as documents.
    Ticket.find(filter)
      .sort({ [sortField]: direction, _id: direction })
      .skip(skip)
      .limit(limit)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  return {
    tickets,
    pagination: getPaginationMetadata(page, limit, totalRecords),
  };
};

export const getTicket = async (
  ticketId: string,
  userId: string,
  role: UserRole,
) => {
  const filter =
    role === UserRole.EMPLOYEE
      ? { _id: ticketId, requester: userId }
      : { _id: ticketId };
  const ticket = await Ticket.findOne(filter).lean();
  if (!ticket) throw new ApiError(404, "Ticket not found");
  return ticket;
};

export const deleteOwnOpenTicket = async (
  ticketId: string,
  requesterId: string,
) => {
  const session = await mongoose.startSession();
  let deleted = false;

  try {
    deleted = await session.withTransaction(async () => {
      // Ownership and open status are checked in the delete itself; comment cleanup commits with it.
      const ticket = await Ticket.findOneAndDelete({
        _id: ticketId,
        requester: requesterId,
        status: TicketStatus.OPEN,
      })
        .select("_id")
        .session(session)
        .lean();

      if (!ticket) return false;
      await Comment.deleteMany({ ticket: ticket._id }).session(session);
      return true;
    });
  } finally {
    await session.endSession();
  }

  if (!deleted) throw new ApiError(404, "Ticket not found");
};

export const assignTicketToSelf = async (ticketId: string, userId: string) => {
  // The conditional update makes claiming atomic and prevents taking another user's assignment.
  const ticket = await Ticket.findOneAndUpdate(
    {
      _id: ticketId,
      $or: [{ assignee: null }, { assignee: userId }],
    },
    { $set: { assignee: userId } },
    { returnDocument: "after", runValidators: true },
  );

  if (ticket) return ticket;

  const exists = await Ticket.exists({ _id: ticketId });
  if (!exists) throw new ApiError(404, "Ticket not found");
  throw new ApiError(409, "Ticket is already assigned to another user");
};

export const updateTicketStatus = async (
  ticketId: string,
  requestedStatus: UpdateTicketStatusInput["status"],
) => {
  // Include the prior state in the update filter so concurrent requests cannot skip or reverse transitions.
  const allowedCurrentStatuses =
    requestedStatus === TicketStatus.IN_PROGRESS
      ? [TicketStatus.OPEN, TicketStatus.IN_PROGRESS]
      : requestedStatus === TicketStatus.RESOLVED
        ? [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED]
        : [];

  const ticket = await Ticket.findOneAndUpdate(
    { _id: ticketId, status: { $in: allowedCurrentStatuses } },
    { $set: { status: requestedStatus } },
    { returnDocument: "after", runValidators: true },
  );
  if (ticket) return ticket;

  const existingTicket = await Ticket.findById(ticketId)
    .select("status")
    .lean();
  if (!existingTicket) throw new ApiError(404, "Ticket not found");
  if (existingTicket.status === requestedStatus) return existingTicket;
  throw new ApiError(
    409,
    `Ticket cannot transition from ${existingTicket.status} to ${requestedStatus}`,
  );
};

const accessibleTicketFilter = (
  ticketId: string,
  userId: string,
  role: UserRole,
) =>
  // Combine ownership with the ticket ID so inaccessible employee tickets look like missing tickets.
  role === UserRole.EMPLOYEE
    ? { _id: ticketId, requester: userId }
    : { _id: ticketId };

export const listTicketComments = async (
  ticketId: string,
  userId: string,
  role: UserRole,
  query: CommentListQuery,
) => {
  const ticket = await Ticket.findOne(
    accessibleTicketFilter(ticketId, userId, role),
  )
    .select("_id")
    .lean();
  if (!ticket) throw new ApiError(404, "Ticket not found");

  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const skip = (page - 1) * limit;
  const [comments, totalRecords] = await Promise.all([
    // Fetch the page and count concurrently while keeping both operations database-bounded.
    Comment.find({ ticket: ticket._id })
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .populate("author", "name email role")
      .lean(),
    Comment.countDocuments({ ticket: ticket._id }),
  ]);

  return {
    comments,
    pagination: getPaginationMetadata(page, limit, totalRecords),
  };
};

export const createTicketComment = async (
  ticketId: string,
  userId: string,
  role: UserRole,
  input: CreateCommentInput,
) => {
  const session = await mongoose.startSession();
  let commentId: mongoose.Types.ObjectId | undefined;

  try {
    commentId = await session.withTransaction(async () => {
      // Validate access and insert in one transaction so a deleted/inaccessible ticket cannot gain a comment.
      const ticket = await Ticket.findOne(
        accessibleTicketFilter(ticketId, userId, role),
      )
        .select("_id")
        .session(session)
        .lean();
      if (!ticket) throw new ApiError(404, "Ticket not found");

      const [comment] = await Comment.create(
        // The author is derived from the authenticated request and cannot be mass-assigned.
        [{ ticket: ticket._id, author: userId, content: input.content }],
        { session },
      );
      return comment._id;
    });
  } finally {
    await session.endSession();
  }

  if (!commentId) throw new ApiError(500, "Unable to create comment");
  const comment = await Comment.findById(commentId)
    .populate("author", "name email role")
    .lean();
  if (!comment) throw new ApiError(500, "Unable to retrieve created comment");
  return comment;
};
