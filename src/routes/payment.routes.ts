import { Router, Request, Response } from "express";
import Stripe from "stripe";
import mongoose from "mongoose";
import { Appointment } from "../models/Appointment";
import { Transaction } from "../models/Transaction";
import {
  verifyToken,
  requireAdmin,
  requireCustomer,
  blockDemoUser,
  AuthRequest,
} from "../middleware/auth";

const router = Router();

const getStripe = (): Stripe => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "STRIPE_SECRET_KEY is not defined in environment variables.",
    );
  }
  return new Stripe(secretKey, {
    apiVersion: "2025-02-24.acacia",
  });
};

/**
 * POST /api/payments/create-checkout-session
 * Customer only: Creates a Stripe Checkout session for a confirmed, unpaid appointment.
 */
router.post(
  "/create-checkout-session",
  verifyToken,
  requireCustomer,
  blockDemoUser(
    "Payments are disabled in Demo Mode. Sign up with your own account to test Stripe Checkout.",
  ),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { appointmentId } = req.body as { appointmentId?: string };

      if (!appointmentId || !mongoose.Types.ObjectId.isValid(appointmentId)) {
        res.status(400).json({ message: "Valid appointmentId is required." });
        return;
      }

      const appointment = await Appointment.findById(appointmentId).populate(
        "serviceId",
        "serviceName category image",
      );

      if (!appointment) {
        res.status(404).json({ message: "Appointment not found." });
        return;
      }

      if (appointment.customerId.toString() !== req.user!._id.toString()) {
        res.status(403).json({
          message: "Forbidden: You can only pay for your own appointments.",
        });
        return;
      }

      if (appointment.status !== "confirmed") {
        res.status(400).json({
          message: "Only confirmed appointments can be paid for.",
        });
        return;
      }

      if (appointment.paymentStatus === "paid") {
        res.status(400).json({
          message: "This appointment has already been paid for.",
        });
        return;
      }

      const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
      const serviceData = appointment.serviceId as unknown as {
        serviceName?: string;
        category?: string;
        image?: string;
      };

      const stripe = getStripe();

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "payment",
        customer_email: req.user!.email,
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: serviceData?.serviceName || "SalonBook Service",
                description: `Appointment on ${appointment.appointmentDate} at ${appointment.timeSlot}`,
                images: serviceData?.image ? [serviceData.image] : [],
              },
              unit_amount: Math.round(appointment.servicePrice * 100),
            },
            quantity: 1,
          },
        ],
        metadata: {
          appointmentId: appointment._id.toString(),
          customerId: req.user!._id.toString(),
        },
        success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${clientUrl}/payment/cancel?appointment_id=${appointment._id.toString()}`,
      });

      res.status(200).json({ url: session.url, sessionId: session.id });
    } catch (error) {
      console.error("Stripe checkout session error:", error);
      res
        .status(500)
        .json({ message: "Failed to create Stripe checkout session." });
    }
  },
);

/**
 * POST /api/payments/webhook
 * Stripe Webhook: MUST receive raw request body (configured in src/index.ts).
 * Verifies Stripe signature and updates appointment paymentStatus to "paid".
 */
export const handleStripeWebhook = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const sig = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    res.status(400).send("Missing Stripe signature or webhook secret.");
    return;
  }

  let event: Stripe.Event;

  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown webhook error";
    console.error("Stripe webhook signature verification failed:", message);
    res.status(400).send(`Webhook Error: ${message}`);
    return;
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const appointmentId = session.metadata?.appointmentId;
      const customerId = session.metadata?.customerId;

      if (appointmentId && customerId && session.payment_status === "paid") {
        // Atomically upsert transaction record so retried/concurrent webhooks never duplicate
        await Transaction.findOneAndUpdate(
          { stripeSessionId: session.id },
          {
            $setOnInsert: {
              appointmentId: new mongoose.Types.ObjectId(appointmentId),
              customerId: new mongoose.Types.ObjectId(customerId),
              amount: (session.amount_total || 0) / 100,
              currency: (session.currency || "usd").toLowerCase(),
              stripeSessionId: session.id,
              status: "paid",
            },
          },
          { upsert: true, new: true },
        );

        await Appointment.findByIdAndUpdate(appointmentId, {
          paymentStatus: "paid",
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.status(500).json({ message: "Failed to process webhook event." });
  }
};

/**
 * GET /api/payments/verify?session_id=...
 * Customer only: Verifies a Stripe Checkout session and idempotently records payment.
 */
router.get(
  "/verify",
  verifyToken,
  requireCustomer,
  blockDemoUser("Payment verification is disabled in Demo Mode."),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const sessionId =
        typeof req.query.session_id === "string"
          ? req.query.session_id.trim()
          : "";

      if (!sessionId) {
        res.status(400).json({ message: "session_id query parameter is required." });
        return;
      }

      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      const appointmentId = session.metadata?.appointmentId;
      const customerId = session.metadata?.customerId;

      if (!appointmentId || !customerId) {
        res.status(400).json({ message: "Invalid checkout session metadata." });
        return;
      }

      if (customerId !== req.user!._id.toString()) {
        res.status(403).json({
          message: "Forbidden: This payment session does not belong to you.",
        });
        return;
      }

      if (session.payment_status !== "paid") {
        res.status(400).json({
          message: "Payment has not been completed yet.",
          paymentStatus: session.payment_status,
        });
        return;
      }

      const existingTx = await Transaction.findOneAndUpdate(
        { stripeSessionId: session.id },
        {
          $setOnInsert: {
            appointmentId: new mongoose.Types.ObjectId(appointmentId),
            customerId: new mongoose.Types.ObjectId(customerId),
            amount: (session.amount_total || 0) / 100,
            currency: (session.currency || "usd").toLowerCase(),
            stripeSessionId: session.id,
            status: "paid",
          },
        },
        { upsert: true, new: true },
      );

      await Appointment.findByIdAndUpdate(appointmentId, {
        paymentStatus: "paid",
      });

      res.status(200).json({
        verified: true,
        paymentStatus: "paid",
        transaction: existingTx,
      });
    } catch (error) {
      console.error("Stripe session verification error:", error);
      res.status(500).json({ message: "Failed to verify payment session." });
    }
  },
);

/**
 * GET /api/payments/my-transactions
 * Customer only: View their own payment history.
 */
router.get(
  "/my-transactions",
  verifyToken,
  requireCustomer,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const transactions = await Transaction.find({
        customerId: req.user!._id,
      })
        .populate({
          path: "appointmentId",
          populate: {
            path: "serviceId",
            select: "serviceName category image",
          },
        })
        .sort({ createdAt: -1 });

      res.status(200).json({ transactions });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch your transactions." });
    }
  },
);

/**
 * GET /api/payments/admin/transactions
 * Admin only: View all payment transactions.
 */
router.get(
  "/admin/transactions",
  verifyToken,
  requireAdmin,
  async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const transactions = await Transaction.find()
        .populate("customerId", "name email image")
        .populate({
          path: "appointmentId",
          select: "appointmentDate timeSlot servicePrice status paymentStatus",
          populate: {
            path: "serviceId",
            select: "serviceName category image",
          },
        })
        .sort({ createdAt: -1 });

      res.status(200).json({ transactions });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch transactions." });
    }
  },
);

export default router;
