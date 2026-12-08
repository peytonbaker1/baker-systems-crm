// Settings for drizzle-kit, the tool that creates/updates tables in Neon.
//   npx drizzle-kit push   -> make the database match lib/db/schema.ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
