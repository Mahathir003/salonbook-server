import mongoose, { Document, Schema } from "mongoose";

export type ServiceStatus = "active" | "inactive";

export interface IService extends Document {
  serviceName: string;
  category: string;
  description: string;
  price: number;
  duration: number;
  image: string;
  status: ServiceStatus;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<IService>(
  {
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0.01, "Price must be a positive number"],
    },
    duration: {
      type: Number,
      required: true,
      min: [1, "Duration must be a positive number (in minutes)"],
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
    collection: "services",
  },
);

export const Service =
  mongoose.models.Service || mongoose.model<IService>("Service", serviceSchema);
