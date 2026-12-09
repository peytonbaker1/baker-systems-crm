// PATCH  /api/tasks/:id -> edit a task or mark it done ({ "status": "done" })
// DELETE /api/tasks/:id -> delete it
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { taskUpdateSchema } from "@/lib/validation";
import { tasksService } from "@/services/tasks.service";

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Task");

  const body = await readBody(request, taskUpdateSchema);
  if (body instanceof Response) return body;

  const task = await tasksService.update(user.id, id, body);
  if (!task) return notFound("Task");
  return Response.json({ task });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await tasksService.remove(user.id, id));
  if (!deleted) return notFound("Task");
  return Response.json({ ok: true });
}
