import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/User";
import { verifyToken, AuthRequest } from "../middleware/auth";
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

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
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
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user profile." });
    }
  },
);

export default router;
