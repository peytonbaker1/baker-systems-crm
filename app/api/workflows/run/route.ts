// POST /api/workflows/run -> run the signed-in user's rules now (the "Run now" button).
// Only ever touches this user's rules and contacts.
import { runWorkflows } from "@/lib/workflows/runner";
import { requireUser } from "@/lib/session";

export async function POST() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const summary = await runWorkflows(user.id);
  return Response.json({ summary });
}
