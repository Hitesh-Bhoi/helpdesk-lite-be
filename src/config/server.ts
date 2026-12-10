import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./env";
import { errorHandler, notFoundHandler } from "../middlewares/error.middleware";
import authRoutes from "../routes/auth.routes";
import ticketRoutes from "../routes/ticket.routes";
import userRoutes from "../routes/user.routes";

export const createServer = () => {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS"));
    },
  }));
  app.use(express.json({ limit: "10kb" }));
  app.use(express.urlencoded({ extended: false, limit: "10kb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/tickets", ticketRoutes);
  app.use("/api/users", userRoutes);
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ success: true, message: "HelpDesk Lite API is healthy" });
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

export const serverConfig = () => {
  const app = createServer();
  return app.listen(env.port, () => {
    console.log(`Server is running on port ${env.port}`);
  });
};
