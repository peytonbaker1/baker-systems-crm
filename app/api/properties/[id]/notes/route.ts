// POST /api/properties/:id/notes { body } -> add your note to a property
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { propertyNoteSchema } from "@/lib/validation";
import { propertyNotesService } from "@/services/property-notes.service";

export async function POST(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Property");

  const body = await readBody(request, propertyNoteSchema);
  if (body instanceof Response) return body;

  const note = await propertyNotesService.create(user.id, id, body.body);
  if (!note) return notFound("Property");
  return Response.json({ note }, { status: 201 });
}
