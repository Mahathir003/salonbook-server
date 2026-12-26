import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/User";
import {
  verifyToken,
  AuthRequest,
  getDemoCustomerEmail,
  isDemoEmail,
} from "../middleware/auth";
import { getSessionFromHeaders } from "../lib/auth";

const router = Router();

/**
 * POST /api/auth/token
 * Exchanges a verified Better Auth session (cookie header) for an Express-signed JWT.
 * Creates the user record if it doesn't exist yet (always with role "customer" —
 * admins cannot be created publicly, though pre-existing admin records keep their role).
 */
router.post("/token", async (req: Request, res: Response): Promise<void> => {
  try {
    const session = await getSessionFromHeaders(req.headers);

    if (!session?.user?.email) {
      res.status(401).json({
        message: "Unauthorized: No active authentication session found.",
      });
      return;
    }

    const normalizedEmail = session.user.email.toLowerCase().trim();
    const sessionName = (
      session.user.name || normalizedEmail.split("@")[0]
    ).trim();
    const sessionImage = session.user.image || "";

    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      user = await User.create({
        name: sessionName,
        email: normalizedEmail,
        image: sessionImage,
        role: "customer",
        isBlocked: false,
      });
    }

    if (user.isBlocked) {
      res.status(403).json({
        message:
          "Your account has been blocked. Please contact the administrator.",
      });
      return;
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      res
        .status(500)
        .json({ message: "Server error: JWT_SECRET is not configured." });
      return;
    }

    const demoFlag = user.role === "customer" && isDemoEmail(user.email);

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        ...(demoFlag ? { isDemo: true } : {}),
      },
      jwtSecret,
      { expiresIn: "7d" },
    );

    res.status(200).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone,
        role: user.role,
        isBlocked: user.isBlocked,
        isDemo: demoFlag,
      },
    });
  } catch (error) {
    console.error("Token generation error:", error);
    res
      .status(500)
      .json({ message: "Failed to generate authentication token." });
  }
});

/**
 * POST /api/auth/demo
 * One-click Demo Customer login for portfolio visitors.
 * Strictly customer-only with server-side restrictions (no payments, no profile edits,
 * capped active bookings). Controlled via ENABLE_DEMO_LOGIN env var.
 */
router.post("/demo", async (_req: Request, res: Response): Promise<void> => {
  try {
    if (process.env.ENABLE_DEMO_LOGIN === "false") {
      res.status(403).json({
        message: "Demo login is currently disabled.",
      });
      return;
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      res
        .status(500)
        .json({ message: "Server error: JWT_SECRET is not configured." });
      return;
    }

    const demoEmail = getDemoCustomerEmail();
    let user = await User.findOne({ email: demoEmail });

    if (!user) {
      user = await User.create({
        name: "Demo Customer",
        email: demoEmail,
        image: "",
        phone: "",
        role: "customer",
        isBlocked: false,
      });
    }

    // Never allow demo login to issue an admin token
    if (user.role !== "customer") {
      res.status(403).json({
        message: "Demo login is restricted to a customer account only.",
      });
      return;
    }

    if (user.isBlocked) {
      res.status(403).json({
        message: "The demo account is temporarily unavailable.",
      });
      return;
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: "customer",
        isDemo: true,
      },
      jwtSecret,
      { expiresIn: "1d" },
    );

    res.status(200).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone,
        role: user.role,
        isBlocked: user.isBlocked,
        isDemo: true,
      },
    });
  } catch (error) {
    console.error("Demo login error:", error);
    res.status(500).json({ message: "Failed to start demo session." });
  }
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
router.get(
  "/me",
  verifyToken,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const user = req.user!;
      res.status(200).json({
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          image: user.image,
          phone: user.phone,
          role: user.role,
          isBlocked: user.isBlocked,
          isDemo: Boolean(req.isDemo),
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user profile." });
    }
  },
);

export default router;
