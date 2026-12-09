// POST /api/contacts/:id/properties/current-home -> "Use as current home": creates a
// current_home property from the contact's own address (no parcel yet; the tab
// offers Find parcel so the match gets confirmed). 409 if one already exists.
import { isUuid, notFound, type IdParams } from "@/lib/api";
import { propertyErrorResponse } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertiesService } from "@/services/properties.service";

export async function POST(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  try {
    const property = await propertiesService.createCurrentHome(user.id, id);
    if (!property) return notFound("Contact");
    return Response.json({ property }, { status: 201 });
  } catch (error) {
    return propertyErrorResponse(error);
  }
}
