// GET /api/workflows/runs -> the most recent workflow runs, for the admin page.
import { requireUser } from "@/lib/session";
import { workflowsService } from "@/services/workflows.service";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const runs = await workflowsService.listRecentRuns(user.id);
  return Response.json({ runs });
}
