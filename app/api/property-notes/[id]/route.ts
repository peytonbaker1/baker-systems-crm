// PATCH  /api/property-notes/:id { body } -> edit a note
// DELETE /api/property-notes/:id          -> delete a note
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { propertyNoteSchema } from "@/lib/validation";
import { propertyNotesService } from "@/services/property-notes.service";

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Note");

  const body = await readBody(request, propertyNoteSchema);
  if (body instanceof Response) return body;

  const note = await propertyNotesService.update(user.id, id, body.body);
  if (!note) return notFound("Note");
  return Response.json({ note });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await propertyNotesService.remove(user.id, id));
  if (!deleted) return notFound("Note");
  return Response.json({ ok: true });
}
