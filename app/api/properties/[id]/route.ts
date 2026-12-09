// PATCH  /api/properties/:id -> edit { address?, label?, type?, parcel?: { source, pin } | null }
//        (parcel links a confirmed match, null unlinks it)
// DELETE /api/properties/:id -> remove the property and its notes
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { propertyErrorResponse } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertyUpdateSchema } from "@/lib/validation";
import { propertiesService } from "@/services/properties.service";

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Property");

  const body = await readBody(request, propertyUpdateSchema);
  if (body instanceof Response) return body;

  try {
    const property = await propertiesService.update(user.id, id, body);
    if (!property) return notFound("Property");
    return Response.json({ property });
  } catch (error) {
    return propertyErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await propertiesService.remove(user.id, id));
  if (!deleted) return notFound("Property");
  return Response.json({ ok: true });
}
