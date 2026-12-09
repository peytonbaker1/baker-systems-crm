// POST /api/contacts/:id/properties/lookup { address } -> matching parcels from the public source.
// SAVES NOTHING. The user picks one, then the page calls POST /api/contacts/:id/properties.
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { PropertyLookupError } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertyLookupSchema } from "@/lib/validation";
import { propertiesService } from "@/services/properties.service";

export async function POST(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  const body = await readBody(request, propertyLookupSchema);
  if (body instanceof Response) return body;

  try {
    const result = await propertiesService.lookup(user.id, id, body.address, body.provider);
    if (!result) return notFound("Contact");
    return Response.json(result);
  } catch (error) {
    if (error instanceof PropertyLookupError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
