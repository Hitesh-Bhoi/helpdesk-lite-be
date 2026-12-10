import mongoose, { type HydratedDocument, type Types } from "mongoose";
import { TicketPriority, TicketStatus } from "../constants/ticket";

export interface ITicket {
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  requester: Types.ObjectId;
  assignee: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type TicketDocument = HydratedDocument<ITicket>;

const ticketSchema = new mongoose.Schema<ITicket>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000,
    },
    priority: {
      type: String,
      enum: Object.values(TicketPriority),
      default: TicketPriority.MEDIUM,
      required: true,
    },
    status: {
      // New tickets start open; transition rules are enforced by the service layer.
      type: String,
      enum: Object.values(TicketStatus),
      default: TicketStatus.OPEN,
      required: true,
    },
    requester: {
      // Requester is assigned from the authenticated user and cannot be changed later.
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    assignee: {
      // A ticket remains unassigned until an agent or admin claims it.
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  // Timestamps support audit history and updated-date sorting.
  { timestamps: true },
);

// Employee-owned and self-assigned listing queries, ordered newest first.
ticketSchema.index({ requester: 1, createdAt: -1, _id: -1 });
ticketSchema.index({ requester: 1, updatedAt: -1, _id: -1 });
ticketSchema.index({ assignee: 1, createdAt: -1, _id: -1 });
ticketSchema.index({ assignee: 1, updatedAt: -1, _id: -1 });

// Agent/admin global listing sorts and the combined status/priority filter path.
ticketSchema.index({ createdAt: -1, _id: -1 });
ticketSchema.index({ updatedAt: -1, _id: -1 });
ticketSchema.index({ status: 1, priority: 1, updatedAt: -1, _id: -1 });
ticketSchema.index({ title: "text" });
// Text search is intentionally limited to ticket titles by the list query API.

export const Ticket =
  (mongoose.models.Ticket as mongoose.Model<ITicket> | undefined) ?? mongoose.model<ITicket>("Ticket", ticketSchema);
