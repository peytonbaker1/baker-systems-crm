// GET    /api/contacts/:id  -> one contact
// PATCH  /api/contacts/:id  -> update some fields
// DELETE /api/contacts/:id  -> delete it (and its activity log and reports)
// Someone else's contact gets the same 404 as a missing one.
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { contactUpdateSchema } from "@/lib/validation";
import { contactsService } from "@/services/contacts.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const contact = isUuid(id) ? await contactsService.get(user.id, id) : null;
  if (!contact) return notFound("Contact");
  return Response.json({ contact });
}

export async function PATCH(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  const body = await readBody(request, contactUpdateSchema);
  if (body instanceof Response) return body;

  const contact = await contactsService.update(user.id, id, body);
  if (!contact) return notFound("Contact");
  return Response.json({ contact });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await contactsService.remove(user.id, id));
  if (!deleted) return notFound("Contact");
  return Response.json({ ok: true });
}
