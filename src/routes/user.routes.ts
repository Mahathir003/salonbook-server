import { Router, Response } from "express";
import mongoose from "mongoose";
import { User } from "../models/User";
import {
  verifyToken,
  requireAdmin,
  blockDemoUser,
  isDemoEmail,
  AuthRequest,
} from "../middleware/auth";

const router = Router();

/**
 * PATCH /api/users/profile
 * Authenticated user: Update their own permitted profile information.
 * Users cannot modify their own role or blocked status.
 */
router.patch(
  "/profile",
  verifyToken,
  blockDemoUser(
    "Profile editing is disabled on the shared Demo Customer account.",
  ),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { name, image, phone } = req.body as {
        name?: string;
        image?: string;
        phone?: string;
      };

      const updateData: Record<string, string> = {};

      if (name !== undefined && name.trim()) {
        updateData.name = name.trim();
      }
      if (image !== undefined) {
        updateData.image = image.trim();
      }
      if (phone !== undefined) {
        updateData.phone = phone.trim();
      }

      if (Object.keys(updateData).length === 0) {
        res
          .status(400)
          .json({ message: "No valid profile fields provided to update." });
        return;
      }

      const updatedUser = await User.findByIdAndUpdate(
        req.user!._id,
        updateData,
        { new: true, runValidators: true },
      );

      if (!updatedUser) {
        res.status(404).json({ message: "User not found." });
        return;
      }

      res.status(200).json({
        message: "Profile updated successfully.",
        user: {
          _id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email,
          image: updatedUser.image,
          phone: updatedUser.phone,
          role: updatedUser.role,
          isBlocked: updatedUser.isBlocked,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to update profile." });
    }
  },
);

/**
 * GET /api/users/admin/customers
 * Admin only: View all registered customers.
 */
router.get(
  "/admin/customers",
  verifyToken,
  requireAdmin,
  async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const customers = await User.find({ role: "customer" }).sort({
        createdAt: -1,
      });
      res.status(200).json({ users: customers });
    } catch (error) {
      res
        .status(500)
        .json({ message: "Failed to fetch registered customers." });
    }
  },
);

/**
 * PATCH /api/users/admin/:id/block
 * Admin only: Block or unblock a customer account.
 */
router.patch(
  "/admin/:id/block",
  verifyToken,
  requireAdmin,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { isBlocked } = req.body as { isBlocked?: boolean };

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid user ID format." });
        return;
      }

      if (typeof isBlocked !== "boolean") {
        res.status(400).json({ message: "isBlocked must be a boolean value." });
        return;
      }

      if (id === req.user!._id.toString()) {
        res
          .status(400)
          .json({ message: "You cannot block your own admin account." });
        return;
      }

      const user = await User.findById(id);
      if (!user) {
        res.status(404).json({ message: "User not found." });
        return;
      }

      if (user.role === "admin") {
        res.status(400).json({ message: "Admin accounts cannot be blocked." });
        return;
      }

      if (isDemoEmail(user.email)) {
        res
          .status(400)
          .json({ message: "The shared demo customer account cannot be blocked." });
        return;
      }

      user.isBlocked = isBlocked;
      await user.save();

      res.status(200).json({
        message: `User ${isBlocked ? "blocked" : "unblocked"} successfully.`,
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
      res.status(500).json({ message: "Failed to update user status." });
    }
  },
);

export default router;
