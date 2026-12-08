// Settings for drizzle-kit, the tool that creates/updates tables in Neon.
//   npx drizzle-kit push   -> make the database match drizzle/schema.ts
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Load .env.local first if it exists, then .env (whichever has DATABASE_URL).
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
