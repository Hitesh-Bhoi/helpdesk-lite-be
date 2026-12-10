import mongoose, { type HydratedDocument, type Types } from "mongoose";

export interface IComment {
  ticket: Types.ObjectId;
  author: Types.ObjectId;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CommentDocument = HydratedDocument<IComment>;

const commentSchema = new mongoose.Schema<IComment>(
  {
    ticket: {
      // Comments belong to one ticket and are removed with it during ticket deletion.
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      required: true,
      immutable: true,
    },
    author: {
      // The author is always derived from the authenticated request, never from comment input.
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000,
    },
  },
  // Timestamps provide a stable chronological comment history.
  { timestamps: true },
);

commentSchema.index({ ticket: 1, createdAt: 1, _id: 1 });
// Supports chronological, paginated comments for a specific ticket.

export const Comment =
  (mongoose.models.Comment as mongoose.Model<IComment> | undefined) ??
  mongoose.model<IComment>("Comment", commentSchema);
