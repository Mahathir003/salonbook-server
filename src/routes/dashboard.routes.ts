import { Router, Response } from "express";
import { Appointment } from "../models/Appointment";
import { Service } from "../models/Service";
import { Transaction } from "../models/Transaction";
import { User } from "../models/User";
import {
  verifyToken,
  requireAdmin,
  requireCustomer,
  AuthRequest,
} from "../middleware/auth";

const router = Router();

/**
 * GET /api/dashboard/customer
 * Customer only: Overview stats for the logged-in customer.
 */
router.get(
  "/customer",
  verifyToken,
  requireCustomer,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const customerId = req.user!._id;

      const [total, pending, confirmed, cancelled] = await Promise.all([
        Appointment.countDocuments({ customerId }),
        Appointment.countDocuments({ customerId, status: "pending" }),
        Appointment.countDocuments({ customerId, status: "confirmed" }),
        Appointment.countDocuments({ customerId, status: "cancelled" }),
      ]);

      res.status(200).json({
        stats: {
          totalAppointments: total,
          pendingAppointments: pending,
          confirmedAppointments: confirmed,
          cancelledAppointments: cancelled,
        },
      });
    } catch (error) {
      console.error("Customer dashboard stats error:", error);
      res
        .status(500)
        .json({ message: "Failed to load customer dashboard stats." });
    }
  },
);

/**
 * GET /api/dashboard/admin
 * Admin only: Overview stats for the salon administrator.
 */
router.get(
  "/admin",
  verifyToken,
  requireAdmin,
  async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const [
        totalCustomers,
        totalActiveServices,
        totalAppointments,
        pendingAppointments,
        confirmedAppointments,
        totalSuccessfulPayments,
      ] = await Promise.all([
        User.countDocuments({ role: "customer" }),
        Service.countDocuments({ status: "active" }),
        Appointment.countDocuments(),
        Appointment.countDocuments({ status: "pending" }),
        Appointment.countDocuments({ status: "confirmed" }),
        Transaction.countDocuments({ status: "paid" }),
      ]);

      res.status(200).json({
        stats: {
          totalCustomers,
          totalActiveServices,
          totalAppointments,
          pendingAppointments,
          confirmedAppointments,
          totalSuccessfulPayments,
        },
      });
    } catch (error) {
      console.error("Admin dashboard stats error:", error);
      res
        .status(500)
        .json({ message: "Failed to load admin dashboard stats." });
    }
  },
);

export default router;
