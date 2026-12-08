// GET  /api/contacts?q=smith   -> the signed-in user's contacts (optional search)
// POST /api/contacts           -> create a contact
import { readBody } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { contactCreateSchema } from "@/lib/validation";
import { contactsService } from "@/services/contacts.service";

export async function GET(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const search = new URL(request.url).searchParams.get("q") ?? undefined;
  const contacts = await contactsService.list(user.id, search);
  return Response.json({ contacts });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await readBody(request, contactCreateSchema);
  if (body instanceof Response) return body;

  const contact = await contactsService.create(user.id, body);
  return Response.json({ contact }, { status: 201 });
}
