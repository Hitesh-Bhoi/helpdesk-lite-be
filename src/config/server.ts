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
  // Browser requests are accepted only from configured frontend origins.
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS"));
    },
  }));
  // Bound request parsing before routing to limit memory use from oversized payloads.
  app.use(express.json({ limit: "10kb" }));
  app.use(express.urlencoded({ extended: false, limit: "10kb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/tickets", ticketRoutes);
  app.use("/api/users", userRoutes);
  app.get("/api/health", (_req, res) => {
    // This endpoint confirms the HTTP app is serving; database readiness is checked at startup.
    res.status(200).json({ success: true, message: "HelpDesk Lite API is healthy" });
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

export const startServer = () => {
  const app = createServer();
  return app.listen(env.port, () => {
    console.log(`Server is running on port ${env.port}`);
  });
};
