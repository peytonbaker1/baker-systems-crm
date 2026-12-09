// GET    /api/reports/:id -> report details (title, run date, contact) without the HTML
// DELETE /api/reports/:id -> delete the report
import { isUuid, notFound, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { reportsService } from "@/services/reports.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const report = isUuid(id) ? await reportsService.getSummary(user.id, id) : null;
  if (!report) return notFound("Report");
  return Response.json({ report });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const deleted = isUuid(id) && (await reportsService.remove(user.id, id));
  if (!deleted) return notFound("Report");
  return Response.json({ ok: true });
}
