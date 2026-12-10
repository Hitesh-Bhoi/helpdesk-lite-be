import mongoose from "mongoose";
import "dotenv/config";

export const connectDatabase = async () => {
  // mongodb connection
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/helpdesk",
  );
  console.log("Connected to MongoDB");
};
