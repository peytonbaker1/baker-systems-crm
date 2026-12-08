// GET /api/health -> checks the app can reach the database.
// Public on purpose (no user data). Handy for confirming a deploy works.
import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export async function GET() {
  // Tell Next.js to run this on every request instead of once at build time.
  await connection();

  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, database: "connected" });
  } catch {
    return Response.json({ ok: false, database: "unreachable" }, { status: 500 });
  }
}
