// GET  /api/contacts/:id/properties -> this contact's saved properties
// POST /api/contacts/:id/properties -> save a parcel picked from a lookup: { provider, parcelId, addressQuery? }
//      (the server fetches the parcel again from the source; it doesn't trust values from the browser)
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { PropertyLookupError } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertyAddSchema } from "@/lib/validation";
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

  const body = await readBody(request, propertyAddSchema);
  if (body instanceof Response) return body;

  try {
    const property = await propertiesService.add(user.id, id, body);
    if (!property) return notFound("Contact");
    return Response.json({ property }, { status: 201 });
  } catch (error) {
    if (error instanceof PropertyLookupError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
