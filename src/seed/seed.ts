import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db";
import { Service } from "../models/Service";
import { User } from "../models/User";

dotenv.config();

const sampleServices = [
  {
    serviceName: "Precision Haircut & Blowout",
    category: "Haircut & Styling",
    description:
      "A tailored haircut designed to suit your face shape and texture, finished with a relaxing scalp massage and signature blowout.",
    price: 45,
    duration: 45,
    image:
      "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Balayage & Gloss Treatment",
    category: "Hair Coloring",
    description:
      "Hand-painted sun-kissed highlights paired with a custom shine-boosting gloss toner for natural, low-maintenance dimension.",
    price: 140,
    duration: 150,
    image:
      "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Keratin Smoothing Therapy",
    category: "Hair Treatment",
    description:
      "Deep conditioning keratin infusion that tames frizz, restores moisture, and leaves hair silky smooth for weeks.",
    price: 120,
    duration: 120,
    image:
      "https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "HydraGlow Signature Facial",
    category: "Facial & Skincare",
    description:
      "Gentle exfoliation, pore extraction, and deep hydration serum infusion to brighten and refresh tired skin.",
    price: 85,
    duration: 60,
    image:
      "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Bridal & Event Soft Glam",
    category: "Makeup",
    description:
      "Long-wear, camera-ready makeup application using luxury skin-prep and lash customization tailored to your event.",
    price: 110,
    duration: 75,
    image:
      "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Gel Manicure & Spa Pedicure",
    category: "Manicure & Pedicure",
    description:
      "Complete nail shaping, cuticle care, exfoliating scrub, relaxing massage, and chip-resistant gel polish finish.",
    price: 65,
    duration: 75,
    image:
      "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Aromatherapy Full Body Massage",
    category: "Spa & Massage",
    description:
      "A deeply restorative massage using warm essential oils to ease muscle tension and calm the nervous system.",
    price: 95,
    duration: 60,
    image:
      "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&q=80",
    status: "active" as const,
  },
  {
    serviceName: "Deep Scalp Detox & Steam",
    category: "Hair Treatment",
    description:
      "Purifying scalp scrub with botanical steam therapy to remove buildup, stimulate circulation, and promote healthy growth.",
    price: 55,
    duration: 40,
    image:
      "https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=800&q=80",
    status: "active" as const,
  },
];

const seedDatabase = async (): Promise<void> => {
  await connectDB();

  try {
    // 1. Seed Services (only if collection is empty to avoid duplicates)
    const existingCount = await Service.countDocuments();
    if (existingCount === 0) {
      await Service.insertMany(sampleServices);
      console.log(`Seeded ${sampleServices.length} salon services.`);
    } else {
      console.log(
        `Skipped services seed (${existingCount} services already exist).`,
      );
    }

    // 2. Ensure Admin user exists (update email via env or default)
    const adminEmail = (
      process.env.ADMIN_EMAIL || "admin@salonbook.com"
    ).toLowerCase();
    const existingAdmin = await User.findOne({ email: adminEmail });

    if (!existingAdmin) {
      await User.create({
        name: "SalonBook Admin",
        email: adminEmail,
        image: "",
        role: "admin",
        isBlocked: false,
      });
      console.log(`Created admin user record for: ${adminEmail}`);
    } else if (existingAdmin.role !== "admin") {
      existingAdmin.role = "admin";
      await existingAdmin.save();
      console.log(`Promoted existing user to admin: ${adminEmail}`);
    } else {
      console.log(`Admin user already exists: ${adminEmail}`);
    }
  } catch (error) {
    console.error("Seeding error:", error);
  } finally {
    await mongoose.connection.close();
    console.log("Database connection closed.");
  }
};

seedDatabase();
