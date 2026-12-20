import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db();

export const auth = betterAuth({
  database: mongodbAdapter(db),
  baseURL:
    process.env.BETTER_AUTH_URL ||
    "https://salonbook-server-eta-blond.vercel.app",
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    process.env.CLIENT_URL || "https://salonbook-client-mauve.vercel.app",
    "https://salonbook-client-mauve.vercel.app",
    "https://salonbook-client-*.vercel.app",
  ].filter(Boolean) as string[],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      prompt: "select_account",
    },
  },
});
