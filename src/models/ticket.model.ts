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
      type: String,
      enum: Object.values(TicketStatus),
      default: TicketStatus.OPEN,
      required: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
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

export const Ticket =
  (mongoose.models.Ticket as mongoose.Model<ITicket> | undefined) ?? mongoose.model<ITicket>("Ticket", ticketSchema);
