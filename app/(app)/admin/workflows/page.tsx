"use client";
// /admin/workflows: manage workflow rules, run them now, and see recent runs.
// For now there's one trigger (days after created) and one action (create a task).
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { WorkflowRule } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";
import { formatDateTime } from "@/lib/format";
import type { RunSummary } from "@/lib/workflows/runner";
import type { RunWithNames } from "@/services/workflows.service";

type RuleJson = Json<WorkflowRule>;
type RunJson = Json<RunWithNames>;

function describeRule(rule: RuleJson): string {
  const days = rule.trigger.days;
  const when = rule.trigger.type === "days_after_created"
    ? days === 0 ? "As soon as a contact is created" : `${days} day${days === 1 ? "" : "s"} after a contact is created`
    : `Trigger "${rule.trigger.type}"`;
  const what = rule.action.type === "create_task"
    ? `add task "${rule.action.title}"${rule.action.due_in_days ? ` due ${rule.action.due_in_days} days later` : ""}`
    : `action "${rule.action.type}"`;
  const who = rule.filter.kind ? ` (${rule.filter.kind === "person" ? "people" : "companies"} only)` : "";
  return `${when}, ${what}${who}.`;
}

export default function WorkflowsPage() {
  const [rules, setRules] = useState<RuleJson[] | null>(null);
  const [runs, setRuns] = useState<RunJson[]>([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<RuleJson | "new" | null>(null);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<RunSummary | null>(null);

  const load = useCallback(() => {
    api<{ rules: RuleJson[] }>("/api/workflows/rules").then((d) => setRules(d.rules)).catch((e) => setError(e.message));
    api<{ runs: RunJson[] }>("/api/workflows/runs").then((d) => setRuns(d.runs)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function act(call: () => Promise<unknown>) {
    setError("");
    try {
      await call();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function runNow() {
    setRunning(true);
    await act(async () => {
      const data = await api<{ summary: RunSummary }>("/api/workflows/run", { method: "POST" });
      setLastRun(data.summary);
    });
    setRunning(false);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Workflows</h1>
          <div className="flex gap-2">
            <button className="btn" onClick={() => setEditing("new")}>+ New rule</button>
            <button className="btn btn-primary" onClick={runNow} disabled={running}>{running ? "Running…" : "Run now"}</button>
          </div>
        </div>
        <p className="muted">Rules add tasks for you automatically. Each rule fires once per contact. Press Run now to check all rules.</p>
        {lastRun && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
            Checked {lastRun.rulesChecked} rule{lastRun.rulesChecked === 1 ? "" : "s"}: {lastRun.fired} fired
            {lastRun.errors > 0 && `, ${lastRun.errors} error${lastRun.errors === 1 ? "" : "s"} (see recent runs)`}.
          </p>
        )}
        {error && <p className="error-text">{error}</p>}
      </div>

      {editing && (
        <RuleForm
          rule={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={(values) =>
            act(async () => {
              if (editing === "new") await api("/api/workflows/rules", { method: "POST", body: values });
              else await api(`/api/workflows/rules/${editing.id}`, { method: "PATCH", body: values });
              setEditing(null);
            })
          }
        />
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Rules</h2>
        {rules === null && <p className="muted">Loading…</p>}
        {rules?.length === 0 && <p className="muted">No rules yet.</p>}
        <ul className="space-y-2">
          {rules?.map((rule) => (
            <li key={rule.id} className={`card space-y-2 ${rule.enabled ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="min-w-0 flex-1">{rule.name}</strong>
                <label className="flex items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => act(() => api(`/api/workflows/rules/${rule.id}`, { method: "PATCH", body: { enabled: !rule.enabled } }))}
                  />
                  On
                </label>
                <button className="btn px-2 py-1 text-xs" onClick={() => setEditing(rule)}>Edit</button>
                <button
                  className="btn btn-danger px-2 py-1 text-xs"
                  onClick={() => confirm(`Delete "${rule.name}"?`) && act(() => api(`/api/workflows/rules/${rule.id}`, { method: "DELETE" }))}
                >
                  Delete
                </button>
              </div>
              <p className="text-sm text-zinc-600">{describeRule(rule)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent runs</h2>
        {runs.length === 0 && <p className="muted">Nothing has run yet.</p>}
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white text-sm empty:hidden">
          {runs.map((run) => (
            <li key={run.id} className="space-y-0.5 px-4 py-2">
              <p>
                <span className={run.status === "ok" ? "text-green-700" : "font-semibold text-red-700"}>{run.status === "ok" ? "✓" : "✗ error"}</span>{" "}
                <strong>{run.ruleName}</strong>
                {run.contactId && run.contactName && (
                  <> → <Link href={`/contacts/${run.contactId}`} className="text-blue-700">{run.contactName}</Link></>
                )}
              </p>
              <p className="text-xs text-zinc-500">
                {formatDateTime(run.firedAt)}
                {typeof run.result.title === "string" && ` · task "${run.result.title}"`}
                {typeof run.result.error === "string" && ` · ${run.result.error}`}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

type RuleValues = {
  name: string;
  enabled: boolean;
  trigger: { type: "days_after_created"; days: number };
  action: { type: "create_task"; title: string; due_in_days: number };
  filter: { kind?: "person" | "company" };
};

function RuleForm({ rule, onSave, onCancel }: { rule?: RuleJson; onSave: (values: RuleValues) => void; onCancel: () => void }) {
  const [name, setName] = useState(rule?.name ?? "30-day check-in");
  const [days, setDays] = useState(String(rule?.trigger.days ?? 30));
  const [title, setTitle] = useState(String(rule?.action.title ?? "Check in with {{contact.name}}"));
  const [dueInDays, setDueInDays] = useState(String(rule?.action.due_in_days ?? 0));
  const [kind, setKind] = useState<string>(rule?.filter.kind ?? "");

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          name,
          enabled: rule?.enabled ?? true,
          trigger: { type: "days_after_created", days: Number(days) },
          action: { type: "create_task", title, due_in_days: Number(dueInDays) },
          filter: kind ? { kind: kind as "person" | "company" } : {},
        });
      }}
    >
      <h2 className="text-lg font-semibold">{rule ? "Edit rule" : "New rule"}</h2>
      <div>
        <label className="label" htmlFor="rule-name">Name</label>
        <input id="rule-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="rule-days">When: days after contact is created</label>
          <input id="rule-days" type="number" min={0} step={1} className="input" value={days} onChange={(e) => setDays(e.target.value)} required />
          <p className="muted mt-1">0 = right away.</p>
        </div>
        <div>
          <label className="label" htmlFor="rule-kind">Applies to</label>
          <select id="rule-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All contacts</option>
            <option value="person">People only</option>
            <option value="company">Companies only</option>
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label className="label" htmlFor="rule-title">Then: add a task called</label>
          <input id="rule-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <p className="muted mt-1">{"{{contact.name}}"} is replaced with the contact&apos;s name. Other fields work too, e.g. {"{{contact.city}}"}.</p>
        </div>
        <div>
          <label className="label" htmlFor="rule-due">Task due (days later)</label>
          <input id="rule-due" type="number" min={0} step={1} className="input" value={dueInDays} onChange={(e) => setDueInDays(e.target.value)} required />
        </div>
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary">Save rule</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
