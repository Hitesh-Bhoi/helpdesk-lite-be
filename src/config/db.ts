import mongoose from "mongoose";
import { env } from "./env";

export const connectDatabase = async () => {
  // Ticket/comment cleanup and last-admin protection rely on MongoDB transactions.
  await mongoose.connect(env.mongodbUri);
  console.log("Connected to MongoDB");
};
