// PATCH  /api/activities/:id -> edit an activity entry
// DELETE /api/activities/:id -> delete it
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { activityUpdateSchema } from "@/lib/validation";
import { activitiesService } from "@/services/activities.service";

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Activity");

  const body = await readBody(request, activityUpdateSchema);
  if (body instanceof Response) return body;

  const activity = await activitiesService.update(user.id, id, body);
  if (!activity) return notFound("Activity");
  return Response.json({ activity });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await activitiesService.remove(user.id, id));
  if (!deleted) return notFound("Activity");
  return Response.json({ ok: true });
}
