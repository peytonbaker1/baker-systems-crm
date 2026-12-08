// Health checks. Each table gets its own service file like this one;
// services hold every query (and, for user data, the user_id ownership checks).
import { sql } from "drizzle-orm";
import { NeonDatabaseProvider } from "@/providers/neon";

export async function isDatabaseReachable(): Promise<boolean> {
  try {
    const { db } = NeonDatabaseProvider.getInstance();
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}
