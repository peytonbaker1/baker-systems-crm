// One shared database connection for the whole app.
// Only server code (API routes, server helpers) should import this file.
// DATABASE_URL comes from .env locally and from Vercel's env settings in production.
// If it's missing, the build still works; queries fail at runtime (see /api/health).
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
