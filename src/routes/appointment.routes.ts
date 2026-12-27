import { Router, Response } from "express";
import mongoose from "mongoose";
import { Appointment } from "../models/Appointment";
import { Service } from "../models/Service";
import {
  verifyToken,
  requireAdmin,
  requireCustomer,
  AuthRequest,
} from "../middleware/auth";

const router = Router();

const ALLOWED_TIME_SLOTS = new Set([
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "01:30 PM",
  "03:00 PM",
  "04:30 PM",
  "06:00 PM",
  "07:00 PM",
]);

const isValidBookingDate = (dateStr: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== dateStr) return false;
  // Allow 1-day tolerance around UTC so no timezone's "today" is falsely rejected
  const minAllowedDate = new Date(Date.now() - 86_400_000)
    .toISOString()
    .slice(0, 10);
  return dateStr >= minAllowedDate;
};

/**
 * POST /api/appointments
 * Customer only: Submit a new appointment request.
 */
router.post(
  "/",
  verifyToken,
  requireCustomer,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { serviceId, appointmentDate, timeSlot, message } = req.body as {
        serviceId?: string;
        appointmentDate?: string;
        timeSlot?: string;
        message?: string;
      };

      if (!serviceId || !appointmentDate || !timeSlot) {
        res.status(400).json({
          message: "Service ID, appointment date, and time slot are required.",
        });
        return;
      }

      const trimmedDate = appointmentDate.trim();
      const trimmedSlot = timeSlot.trim();

      if (!isValidBookingDate(trimmedDate)) {
        res.status(400).json({
          message:
            "Please select a valid upcoming appointment date (YYYY-MM-DD).",
        });
        return;
      }

      if (!ALLOWED_TIME_SLOTS.has(trimmedSlot)) {
        res.status(400).json({
          message: "Please choose one of the available salon time slots.",
        });
        return;
      }

      if (!mongoose.Types.ObjectId.isValid(serviceId)) {
        res.status(400).json({ message: "Invalid service ID format." });
        return;
      }

      const service = await Service.findById(serviceId);
      if (!service) {
        res.status(404).json({ message: "Service not found." });
        return;
      }

      if (service.status !== "active") {
        res.status(400).json({
          message: "This service is currently inactive and cannot be booked.",
        });
        return;
      }

      // Limit active bookings on the shared demo customer account to prevent abuse
      if (req.isDemo) {
        const activeDemoCount = await Appointment.countDocuments({
          customerId: req.user!._id,
          status: { $in: ["pending", "confirmed"] },
        });
        if (activeDemoCount >= 5) {
          res.status(429).json({
            message:
              "Demo mode allows up to 5 active bookings at a time. Cancel one or create your own account to book more.",
          });
          return;
        }
      }

      // Check for duplicate active appointment on same service, date, and time slot
      const existingAppointment = await Appointment.findOne({
        serviceId: service._id,
        appointmentDate: trimmedDate,
        timeSlot: trimmedSlot,
        status: { $in: ["pending", "confirmed"] },
      });

      if (existingAppointment) {
        res.status(409).json({
          message:
            "This time slot is already booked for the selected date. Please choose another slot.",
        });
        return;
      }

      const appointment = await Appointment.create({
        serviceId: service._id,
        customerId: req.user!._id,
        appointmentDate: trimmedDate,
        timeSlot: trimmedSlot,
        message: message ? message.trim() : "",
        servicePrice: service.price,
        paymentStatus: "unpaid",
        status: "pending",
      });

      res.status(201).json({
        message: "Appointment request submitted successfully.",
        appointment,
      });
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
        res.status(409).json({
          message: "This time slot is already booked for the selected date.",
        });
        return;
      }
      console.error("Create appointment error:", error);
      res
        .status(500)
        .json({ message: "Failed to submit appointment request." });
    }
  },
);

/**
 * GET /api/appointments/my
 * Customer only: View logged-in customer's own appointments.
 */
router.get(
  "/my",
  verifyToken,
  requireCustomer,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const appointments = await Appointment.find({
        customerId: req.user!._id,
      })
        .populate(
          "serviceId",
          "serviceName category image duration price status",
        )
        .sort({ createdAt: -1 });

      res.status(200).json({ appointments });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch your appointments." });
    }
  },
);

/**
 * PATCH /api/appointments/:id/cancel
 * Customer only: Cancel their own PENDING appointment.
 */
router.patch(
  "/:id/cancel",
  verifyToken,
  requireCustomer,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid appointment ID format." });
        return;
      }

      const appointment = await Appointment.findById(id);
      if (!appointment) {
        res.status(404).json({ message: "Appointment not found." });
        return;
      }

      if (appointment.customerId.toString() !== req.user!._id.toString()) {
        res.status(403).json({
          message: "Forbidden: You can only cancel your own appointments.",
        });
        return;
      }

      if (appointment.status !== "pending") {
        res.status(400).json({
          message: `Cannot cancel an appointment that is already ${appointment.status}.`,
        });
        return;
      }

      appointment.status = "cancelled";
      await appointment.save();

      res.status(200).json({
        message: "Appointment cancelled successfully.",
        appointment,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to cancel appointment." });
    }
  },
);

/**
 * GET /api/appointments/admin/all
 * Admin only: View all appointment requests across all customers.
 */
router.get(
  "/admin/all",
  verifyToken,
  requireAdmin,
  async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const appointments = await Appointment.find()
        .populate("serviceId", "serviceName category image duration price")
        .populate("customerId", "name email image phone")
        .sort({ createdAt: -1 });

      res.status(200).json({ appointments });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch appointments." });
    }
  },
);

/**
 * PATCH /api/appointments/:id/status
 * Admin only: Confirm a pending appointment or cancel a pending/confirmed appointment.
 */
router.patch(
  "/:id/status",
  verifyToken,
  requireAdmin,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status } = req.body as { status?: "confirmed" | "cancelled" };

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid appointment ID format." });
        return;
      }

      if (status !== "confirmed" && status !== "cancelled") {
        res.status(400).json({
          message: "Status must be either 'confirmed' or 'cancelled'.",
        });
        return;
      }

      const appointment = await Appointment.findById(id);
      if (!appointment) {
        res.status(404).json({ message: "Appointment not found." });
        return;
      }

      if (status === "confirmed" && appointment.status !== "pending") {
        res.status(400).json({
          message: "Only pending appointments can be confirmed.",
        });
        return;
      }

      if (status === "cancelled" && appointment.status === "cancelled") {
        res.status(400).json({
          message: "Appointment is already cancelled.",
        });
        return;
      }

      appointment.status = status;
      await appointment.save();

      const responseMessage =
        status === "cancelled" && appointment.paymentStatus === "paid"
          ? "Appointment cancelled. Note: this booking is already paid — issue any refund directly in Stripe."
          : `Appointment ${status} successfully.`;

      res.status(200).json({
        message: responseMessage,
        appointment,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to update appointment status." });
    }
  },
);

export default router;
