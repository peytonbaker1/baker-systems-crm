// GET  /api/contacts/:id/activities -> this contact's activity log, newest first
// POST /api/contacts/:id/activities -> add an entry
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { activityCreateSchema } from "@/lib/validation";
import { activitiesService } from "@/services/activities.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const activities = isUuid(id) ? await activitiesService.listForContact(user.id, id) : null;
  if (!activities) return notFound("Contact");
  return Response.json({ activities });
}

export async function POST(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  const body = await readBody(request, activityCreateSchema);
  if (body instanceof Response) return body;

  const activity = await activitiesService.create(user.id, id, body);
  if (!activity) return notFound("Contact");
  return Response.json({ activity }, { status: 201 });
}
