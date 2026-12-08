// Better Auth setup: email + password accounts stored in our Neon database.
// Better Auth hashes passwords itself; we never see or store plain text.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { NeonDatabaseProvider } from "@/providers/neon";
import * as schema from "@/drizzle/schema";

// Vercel preview deploys get their own URLs; let sign-in work there too.
const vercelOrigins = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
  .filter(Boolean)
  .map((host) => `https://${host}`);

export const auth = betterAuth({
  // BETTER_AUTH_SECRET and BETTER_AUTH_URL are read from the environment automatically.
  database: drizzleAdapter(NeonDatabaseProvider.getInstance().db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  trustedOrigins: vercelOrigins,
  // Must stay last: lets server code set Better Auth's cookies.
  plugins: [nextCookies()],
});
