import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import connectDB from "./config/db";
import { getAuthHandler } from "./lib/auth";

import authRoutes from "./routes/auth.routes";
import serviceRoutes from "./routes/service.routes";
import appointmentRoutes from "./routes/appointment.routes";
import userRoutes from "./routes/user.routes";
import paymentRoutes, { handleStripeWebhook } from "./routes/payment.routes";
import dashboardRoutes from "./routes/dashboard.routes";

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  process.env.CLIENT_URL,
  "https://salonbook-client-mauve.vercel.app",
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Stripe webhooks, curl, Postman)
      // plus main domain and Vercel preview deployments for salonbook-client
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^https:\/\/salonbook-client-.*\.vercel\.app$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error(`CORS policy blocked origin: ${origin}`));
      }
    },
    credentials: true,
  }),
);

// Better Auth handler MUST be mounted BEFORE express.json()
// Pass our custom JWT endpoints through to authRoutes below.
app.all(
  "/api/auth/*",
  async (req: Request, res: Response, next: NextFunction) => {
    if (
      req.path === "/api/auth/token" ||
      req.path === "/api/auth/me" ||
      req.path === "/api/auth/demo"
    ) {
      return next();
    }
    try {
      const handler = await getAuthHandler();
      return handler(req, res);
    } catch (err) {
      next(err);
    }
  },
);

// Ensure MongoDB (Mongoose) is connected for serverless/Vercel requests before DB routes run
app.use("/api", async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// Stripe Webhook MUST be mounted BEFORE express.json() so it receives the raw body
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook,
);

// Standard body parsers for all other routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check route
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    message: "SalonBook API is running",
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dashboard", dashboardRoutes);

// 404 Handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ message: "API route not found." });
});

// Global Error Handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled server error:", err.message);
  res.status(500).json({
    message: err.message || "Internal server error.",
  });
});

// Start server after connecting to MongoDB (local / traditional hosting)
const startServer = async (): Promise<void> => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`SalonBook server listening on http://localhost:${PORT}`);
  });
};

if (!process.env.VERCEL) {
  startServer();
}

export default app;
