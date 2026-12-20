import { IncomingHttpHeaders } from "http";
import { MongoClient } from "mongodb";

let cachedClient: MongoClient | null = null;
let cachedAuth: any = null;
let cachedHandler: any = null;
let cachedFromNodeHeaders: ((headers: IncomingHttpHeaders) => Headers) | null =
  null;

// Dynamic import helper that stays an ES import() even when TypeScript compiles to CommonJS
const dynamicImport = new Function("modulePath", "return import(modulePath)");

export const getAuth = async () => {
  if (cachedAuth) return cachedAuth;

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(mongoUri);
    await cachedClient.connect();
  }

  const db = cachedClient.db();

  const { betterAuth } = await dynamicImport("better-auth");
  const { mongodbAdapter } = await dynamicImport(
    "better-auth/adapters/mongodb",
  );

  const isProduction = process.env.NODE_ENV === "production";
  const baseURL =
    process.env.BETTER_AUTH_URL ||
    (isProduction
      ? "https://salonbook-server-eta-blond.vercel.app"
      : `http://localhost:${process.env.PORT || 5000}`);

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  cachedAuth = betterAuth({
    database: mongodbAdapter(db),
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
    },
    trustedOrigins: [
      "http://localhost:3000",
      "http://localhost:3001",
      process.env.CLIENT_URL,
      "https://salonbook-client-mauve.vercel.app",
      "https://salonbook-client-*.vercel.app",
    ].filter(Boolean) as string[],
    advanced: {
      defaultCookieAttributes: {
        sameSite: isProduction ? "none" : "lax",
        secure: isProduction,
      },
    },
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
              prompt: "select_account",
            },
          },
        }
      : {}),
  });

  return cachedAuth;
};

export const getAuthHandler = async () => {
  if (cachedHandler) return cachedHandler;

  const auth = await getAuth();
  const { toNodeHandler } = await dynamicImport("better-auth/node");
  cachedHandler = toNodeHandler(auth);
  return cachedHandler;
};

export const getSessionFromHeaders = async (headers: IncomingHttpHeaders) => {
  const auth = await getAuth();

  if (!cachedFromNodeHeaders) {
    const nodeIntegration = await dynamicImport("better-auth/node");
    cachedFromNodeHeaders = nodeIntegration.fromNodeHeaders;
  }

  return auth.api.getSession({
    headers: cachedFromNodeHeaders!(headers),
  });
};
