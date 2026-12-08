// GET  /api/contacts/:id/reports -> this contact's research reports (no HTML, just details)
// POST /api/contacts/:id/reports -> upload one: { title, runDate: "YYYY-MM-DD", html }
import { isUuid, notFound, readBody, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { reportCreateSchema } from "@/lib/validation";
import { reportsService } from "@/services/reports.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const reports = isUuid(id) ? await reportsService.listForContact(user.id, id) : null;
  if (!reports) return notFound("Contact");
  return Response.json({ reports });
}

export async function POST(request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  if (!isUuid(id)) return notFound("Contact");

  const body = await readBody(request, reportCreateSchema);
  if (body instanceof Response) return body;

  const report = await reportsService.create(user.id, id, body);
  if (!report) return notFound("Contact");
  return Response.json({ report }, { status: 201 });
}
