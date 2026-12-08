// GET  /api/workflows/rules -> the signed-in user's workflow rules
// POST /api/workflows/rules -> create a rule
import { readBody } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { workflowRuleCreateSchema } from "@/lib/validation";
import { workflowsService } from "@/services/workflows.service";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const rules = await workflowsService.listRules(user.id);
  return Response.json({ rules });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await readBody(request, workflowRuleCreateSchema);
  if (body instanceof Response) return body;

  const rule = await workflowsService.createRule(user.id, body);
  return Response.json({ rule }, { status: 201 });
}
