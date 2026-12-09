// PATCH  /api/workflows/rules/:id -> edit a rule, or turn it on/off ({ "enabled": false })
// DELETE /api/workflows/rules/:id -> delete it (and its run log)
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { workflowRuleUpdateSchema } from "@/lib/validation";
import { workflowsService } from "@/services/workflows.service";

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Rule");

  const body = await readBody(request, workflowRuleUpdateSchema);
  if (body instanceof Response) return body;

  const rule = await workflowsService.updateRule(user.id, id, body);
  if (!rule) return notFound("Rule");
  return Response.json({ rule });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await workflowsService.removeRule(user.id, id));
  if (!deleted) return notFound("Rule");
  return Response.json({ ok: true });
}
