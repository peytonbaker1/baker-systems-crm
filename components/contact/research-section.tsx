"use client";
// Research section on a contact's profile: AEO engine reports for this client.
// Upload a research.html, list reports, open the latest with one big button.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type Json } from "@/lib/client-api";
import { formatPlainDate, toDateInput } from "@/lib/format";
import { MAX_REPORT_BYTES } from "@/lib/validation";
import type { ReportSummary } from "@/services/reports.service";

type ReportJson = Json<ReportSummary>;

export function ResearchSection({ contactId }: { contactId: string }) {
  const [reports, setReports] = useState<ReportJson[] | null>(null);
  const [error, setError] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  const load = useCallback(() => {
    api<{ reports: ReportJson[] }>(`/api/contacts/${contactId}/reports`)
      .then((data) => setReports(data.reports))
      .catch((err) => setError(err.message));
  }, [contactId]);

  useEffect(load, [load]);

  async function remove(id: string) {
    if (!confirm("Delete this report?")) return;
    try {
      await api(`/api/reports/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const latest = reports?.[0];
  const viewerUrl = (id: string) => `/contacts/${contactId}/research/${id}`;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Research</h2>
        <button className="btn" onClick={() => setShowUpload((v) => !v)}>{showUpload ? "Close" : "Upload research"}</button>
      </div>

      {latest && (
        <Link href={viewerUrl(latest.id)} className="btn btn-primary btn-big w-full">
          See research results
        </Link>
      )}

      {showUpload && (
        <UploadForm
          contactId={contactId}
          onUploaded={() => {
            setShowUpload(false);
            load();
          }}
        />
      )}

      {error && <p className="error-text">{error}</p>}
      {reports?.length === 0 && !showUpload && <p className="muted">No research reports yet.</p>}

      {reports && reports.length > 0 && (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white">
          {reports.map((report) => (
            <li key={report.id} className="flex items-center gap-3 px-4 py-3">
              <Link href={viewerUrl(report.id)} className="min-w-0 flex-1">
                <span className="block font-medium text-blue-700">{report.title}</span>
                <span className="text-xs text-zinc-500">Run {formatPlainDate(report.runDate)}</span>
              </Link>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => remove(report.id)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function UploadForm({ contactId, onUploaded }: { contactId: string; onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [runDate, setRunDate] = useState(toDateInput(new Date()));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The AEO engine names folders like 2026-11-19T19-36-20; we can't see the folder
  // from the browser, so just default the title from the file name.
  function pickFile(picked: File | null) {
    setFile(picked);
    if (picked && !title) setTitle(`Research report ${new Date().toLocaleDateString()}`);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return setError("Pick a research.html file.");
    if (file.size > MAX_REPORT_BYTES) return setError("That file is too big (limit is about 4 MB).");
    setError("");
    setBusy(true);
    try {
      const html = await file.text();
      await api(`/api/contacts/${contactId}/reports`, { method: "POST", body: { title, runDate, html } });
      onUploaded();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-3">
      <div>
        <label className="label" htmlFor="report-file">research.html file</label>
        <input id="report-file" type="file" accept=".html,.htm,text/html" className="block w-full text-sm" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} required />
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <div>
          <label className="label" htmlFor="report-title">Title</label>
          <input id="report-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="report-date">Run date</label>
          <input id="report-date" type="date" className="input" value={runDate} onChange={(e) => setRunDate(e.target.value)} required />
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
    </form>
  );
}
