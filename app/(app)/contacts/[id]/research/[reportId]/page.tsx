"use client";
// /contacts/:id/research/:reportId: a research report, full screen.
// The report is shown in a sandboxed iframe (no scripts, no access to our site),
// loaded from an API route that checks the report is yours.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type Json } from "@/lib/client-api";
import { formatPlainDate } from "@/lib/format";
import type { ReportSummary } from "@/services/reports.service";

export default function ReportViewerPage() {
  const { id, reportId } = useParams<{ id: string; reportId: string }>();
  const [report, setReport] = useState<Json<ReportSummary> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ report: Json<ReportSummary> }>(`/api/reports/${reportId}`)
      .then((data) => setReport(data.report))
      .catch((err) => setError(err.message));
  }, [reportId]);

  return (
    // Break out of the page's normal width so the report gets the whole screen.
    <div className="fixed inset-0 z-10 flex flex-col bg-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-200 px-4 py-2">
        <Link href={`/contacts/${id}`} className="btn">← Back</Link>
        {report && (
          <p className="min-w-0 flex-1 truncate text-sm">
            <strong>{report.title}</strong> <span className="text-zinc-500">· run {formatPlainDate(report.runDate)}</span>
          </p>
        )}
        <a href={`/api/reports/${reportId}/html`} target="_blank" rel="noopener" className="text-sm text-blue-700">Open in new tab</a>
      </div>
      {error ? (
        <p className="error-text m-4">{error}</p>
      ) : (
        <iframe
          src={`/api/reports/${reportId}/html`}
          title={report?.title ?? "Research report"}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          className="w-full flex-1 border-0"
        />
      )}
    </div>
  );
}
