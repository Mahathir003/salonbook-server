import { IncomingHttpHeaders } from "http";
import { MongoClient } from "mongodb";

let cachedClient: MongoClient | null = null;
let cachedAuth: any = null;
let cachedAuthPromise: Promise<any> | null = null;
let cachedHandler: any = null;
let cachedFromNodeHeaders: ((headers: IncomingHttpHeaders) => Headers) | null =
  null;

// Keep a real runtime ES import() even when TypeScript compiles to CommonJS
// (fixes ERR_REQUIRE_ESM on Node 20 / Vercel).
const dynamicImport = new Function("modulePath", "return import(modulePath)");

// Static references solely so Vercel's @vercel/nft file tracer bundles better-auth
// and all of its transitive dependencies into the serverless deployment.
const traceBetterAuthDeps = () => {
  if (process.env.__VERCEL_NFT_TRACE__ === "1") {
    void import("better-auth");
    void import("better-auth/adapters/mongodb");
    void import("better-auth/node");
  }
};
traceBetterAuthDeps();

export const getAuth = async () => {
  if (cachedAuth) return cachedAuth;
  if (cachedAuthPromise) return cachedAuthPromise;

  cachedAuthPromise = (async () => {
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
        ? "https://salonbook-client-mauve.vercel.app"
        : process.env.CLIENT_URL || "http://localhost:3000");
    const useSecureCookies = baseURL.startsWith("https://");

    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

    cachedAuth = betterAuth({
      database: mongodbAdapter(db),
      baseURL,
      secret: process.env.BETTER_AUTH_SECRET,
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 6,
      },
      account: {
        storeStateStrategy: "database",
      },
      trustedOrigins: [
        "http://localhost:3000",
        "http://localhost:3001",
        process.env.CLIENT_URL,
        "https://salonbook-client-mauve.vercel.app",
        "https://salonbook-client-*.vercel.app",
        "https://salonbook-server-eta-blond.vercel.app",
      ].filter(Boolean) as string[],
      advanced: {
        defaultCookieAttributes: {
          sameSite: "lax",
          secure: useSecureCookies,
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
  })().catch((err) => {
    cachedAuthPromise = null;
    throw err;
  });

  return cachedAuthPromise;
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
