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
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      required: true,
      immutable: true,
    },
    author: {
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
  { timestamps: true },
);

commentSchema.index({ ticket: 1, createdAt: 1, _id: 1 });

export const Comment =
  (mongoose.models.Comment as mongoose.Model<IComment> | undefined) ?? mongoose.model<IComment>("Comment", commentSchema);
