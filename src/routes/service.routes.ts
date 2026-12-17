import { Router, Request, Response } from "express";
import mongoose from "mongoose";
import { Service } from "../models/Service";
import { verifyToken, requireAdmin } from "../middleware/auth";

const router = Router();

/**
 * GET /api/services
 * Public: Get active services with optional search, category filter, and price sort.
 * Query params: ?search=hair&category=Haircut%20%26%20Styling&sort=asc|desc&limit=6
 */
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, category, sort, limit } = req.query as {
      search?: string;
      category?: string;
      sort?: string;
      limit?: string;
    };

    const filter: Record<string, unknown> = { status: "active" };

    if (search && search.trim()) {
      filter.serviceName = { $regex: search.trim(), $options: "i" };
    }

    if (category && category.trim() && category !== "all") {
      filter.category = category.trim();
    }

    let sortOption: Record<string, 1 | -1> = { createdAt: -1 };
    if (sort === "asc") {
      sortOption = { price: 1 };
    } else if (sort === "desc") {
      sortOption = { price: -1 };
    }

    let query = Service.find(filter).sort(sortOption);

    if (limit && !Number.isNaN(Number(limit)) && Number(limit) > 0) {
      query = query.limit(Number(limit));
    }

    const services = await query;
    res.status(200).json({ services });
  } catch (error) {
    console.error("Fetch services error:", error);
    res.status(500).json({ message: "Failed to fetch services." });
  }
});

/**
 * GET /api/services/admin/all
 * Admin only: View all services (both active and inactive).
 */
router.get(
  "/admin/all",
  verifyToken,
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const services = await Service.find().sort({ createdAt: -1 });
      res.status(200).json({ services });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch all services." });
    }
  },
);

/**
 * GET /api/services/categories
 * Public: Get distinct categories of active services.
 */
router.get(
  "/categories",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const categories = await Service.distinct("category", {
        status: "active",
      });
      res.status(200).json({ categories });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch service categories." });
    }
  },
);

/**
 * GET /api/services/:id
 * Public/Protected helper: Get a single service by ID.
 * Validates ObjectId and returns 404 if not found.
 */
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: "Invalid service ID format." });
      return;
    }

    const service = await Service.findById(id);
    if (!service) {
      res.status(404).json({ message: "Service not found." });
      return;
    }

    res.status(200).json({ service });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch service details." });
  }
});

/**
 * POST /api/services
 * Admin only: Create a new salon service.
 */
router.post(
  "/",
  verifyToken,
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        serviceName,
        category,
        description,
        price,
        duration,
        image,
        status,
      } = req.body as {
        serviceName?: string;
        category?: string;
        description?: string;
        price?: number;
        duration?: number;
        image?: string;
        status?: "active" | "inactive";
      };

      if (!serviceName || !category || !description || !image) {
        res.status(400).json({
          message:
            "Service name, category, description, and image are required.",
        });
        return;
      }

      if (price === undefined || Number(price) <= 0) {
        res.status(400).json({ message: "Price must be a positive number." });
        return;
      }

      if (duration === undefined || Number(duration) <= 0) {
        res.status(400).json({
          message: "Estimated duration must be a positive number (in minutes).",
        });
        return;
      }

      const service = await Service.create({
        serviceName: serviceName.trim(),
        category: category.trim(),
        description: description.trim(),
        price: Number(price),
        duration: Number(duration),
        image: image.trim(),
        status: status === "inactive" ? "inactive" : "active",
      });

      res.status(201).json({
        message: "Service created successfully.",
        service,
      });
    } catch (error) {
      console.error("Create service error:", error);
      res.status(500).json({ message: "Failed to create service." });
    }
  },
);

/**
 * PATCH /api/services/:id
 * Admin only: Update service details or toggle active/inactive status.
 */
router.patch(
  "/:id",
  verifyToken,
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid service ID format." });
        return;
      }

      const {
        serviceName,
        category,
        description,
        price,
        duration,
        image,
        status,
      } = req.body as {
        serviceName?: string;
        category?: string;
        description?: string;
        price?: number;
        duration?: number;
        image?: string;
        status?: "active" | "inactive";
      };

      const updateData: Record<string, unknown> = {};

      if (serviceName !== undefined)
        updateData.serviceName = serviceName.trim();
      if (category !== undefined) updateData.category = category.trim();
      if (description !== undefined)
        updateData.description = description.trim();
      if (image !== undefined) updateData.image = image.trim();
      if (status === "active" || status === "inactive")
        updateData.status = status;

      if (price !== undefined) {
        if (Number(price) <= 0) {
          res.status(400).json({ message: "Price must be a positive number." });
          return;
        }
        updateData.price = Number(price);
      }

      if (duration !== undefined) {
        if (Number(duration) <= 0) {
          res.status(400).json({
            message:
              "Estimated duration must be a positive number (in minutes).",
          });
          return;
        }
        updateData.duration = Number(duration);
      }

      const service = await Service.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      });

      if (!service) {
        res.status(404).json({ message: "Service not found." });
        return;
      }

      res.status(200).json({
        message: "Service updated successfully.",
        service,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to update service." });
    }
  },
);

/**
 * DELETE /api/services/:id
 * Admin only: Delete a salon service.
 */
router.delete(
  "/:id",
  verifyToken,
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid service ID format." });
        return;
      }

      const deleted = await Service.findByIdAndDelete(id);
      if (!deleted) {
        res.status(404).json({ message: "Service not found." });
        return;
      }

      res.status(200).json({ message: "Service deleted successfully." });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete service." });
    }
  },
);

export default router;
