// GET /api/health -> checks the app can reach the database.
// Public on purpose (no user data). Handy for confirming a deploy works.
import { connection } from "next/server";
import { isDatabaseReachable } from "@/services/health.service";

export async function GET() {
  // Tell Next.js to run this on every request instead of once at build time.
  await connection();

  if (await isDatabaseReachable()) {
    return Response.json({ ok: true, database: "connected" });
  }
  return Response.json({ ok: false, database: "unreachable" }, { status: 500 });
}
