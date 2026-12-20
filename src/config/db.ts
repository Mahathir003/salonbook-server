import mongoose from "mongoose";

let cachedPromise: Promise<typeof mongoose> | null = null;

const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  try {
    if (!cachedPromise) {
      cachedPromise = mongoose.connect(mongoUri);
    }
    const conn = await cachedPromise;
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    cachedPromise = null;
    console.error("MongoDB connection error:", error);
    if (process.env.VERCEL) {
      throw error;
    }
    process.exit(1);
  }
};

export default connectDB;
