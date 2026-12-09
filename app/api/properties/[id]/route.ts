// DELETE /api/properties/:id -> remove a saved property from its contact
import { isUuid, notFound, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { propertiesService } from "@/services/properties.service";

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await propertiesService.remove(user.id, id));
  if (!deleted) return notFound("Property");
  return Response.json({ ok: true });
}
