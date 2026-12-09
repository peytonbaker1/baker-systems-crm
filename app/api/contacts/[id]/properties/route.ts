// GET  /api/contacts/:id/properties -> this contact's properties (tabs), each with its
//      public parcel record (if linked) and your notes
// POST /api/contacts/:id/properties -> add one: { address, label?, type?, parcel?: { source, pin } | null }
//      parcel = the match you confirmed; null = "Save anyway" without a parcel.
//      The server fetches the parcel again from the source; it doesn't trust browser values.
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { propertyErrorResponse } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertyCreateSchema } from "@/lib/validation";
import { propertiesService } from "@/services/properties.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const list = isUuid(id) ? await propertiesService.listForContact(user.id, id) : null;
  if (!list) return notFound("Contact");
  return Response.json({ properties: list });
}

export async function POST(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  const body = await readBody(request, propertyCreateSchema);
  if (body instanceof Response) return body;

  try {
    const property = await propertiesService.create(user.id, id, body);
    if (!property) return notFound("Contact");
    return Response.json({ property }, { status: 201 });
  } catch (error) {
    return propertyErrorResponse(error);
  }
}
