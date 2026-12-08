// GET /api/reports/:id/html -> the report itself, as a web page.
// The viewer page shows this inside a sandboxed <iframe>. The report HTML is
// treated as untrusted: the Content-Security-Policy "sandbox" header below
// sandboxes it even if someone opens this URL directly in a tab.
import { isUuid, type IdParams } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { reportsService } from "@/services/reports.service";

export async function GET(_request: Request, { params }: IdParams) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await params;
  const html = isUuid(id) ? await reportsService.getHtml(user.id, id) : null;
  if (html === null) {
    return new Response("Report not found.", { status: 404, headers: { "Content-Type": "text/plain" } });
  }

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // No scripts at all (real AEO reports are pure HTML + inline CSS). Links may open in a new tab.
      "Content-Security-Policy": "sandbox allow-popups allow-popups-to-escape-sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
