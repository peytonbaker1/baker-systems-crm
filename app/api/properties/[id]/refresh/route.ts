// POST /api/properties/:id/refresh -> fetch fresh data from the public source and save it
import { isUuid, notFound, type IdParams } from "@/lib/api";
import { PropertyLookupError } from "@/lib/property/types";
import { requireUser } from "@/lib/session";
import { propertiesService } from "@/services/properties.service";

export async function POST(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Property");

  try {
    const property = await propertiesService.refresh(user.id, id);
    if (!property) return notFound("Property");
    return Response.json({ property });
  } catch (error) {
    if (error instanceof PropertyLookupError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
