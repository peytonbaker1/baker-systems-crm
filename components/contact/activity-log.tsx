"use client";
// The activity log on a contact's profile: add, edit, delete entries, newest first.
import { useCallback, useEffect, useState } from "react";
import { ACTIVITY_TYPES, type Activity } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";
import { formatDateTime, fromDateTimeInput, toDateTimeInput } from "@/lib/format";

type ActivityJson = Json<Activity>;

const SOURCE_BADGE: Record<string, string> = {
  ai: "bg-purple-100 text-purple-800",
  workflow: "bg-amber-100 text-amber-800",
};

export function ActivityLog({ contactId, refreshKey }: { contactId: string; refreshKey?: number }) {
  const [activities, setActivities] = useState<ActivityJson[] | null>(null);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ activities: ActivityJson[] }>(`/api/contacts/${contactId}/activities`)
      .then((data) => setActivities(data.activities))
      .catch((err) => setError(err.message));
  }, [contactId]);

  useEffect(load, [load, refreshKey]);

  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    try {
      await api(`/api/activities/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Activity log</h2>
      <ActivityEditor
        key="new"
        onSave={async (values) => {
          await api(`/api/contacts/${contactId}/activities`, { method: "POST", body: values });
          load();
        }}
      />
      {error && <p className="error-text">{error}</p>}
      {activities === null && !error && <p className="muted">Loading…</p>}
      {activities?.length === 0 && <p className="muted">Nothing logged yet.</p>}

      <ul className="space-y-2">
        {activities?.map((activity) =>
          editingId === activity.id ? (
            <li key={activity.id}>
              <ActivityEditor
                activity={activity}
                onCancel={() => setEditingId(null)}
                onSave={async (values) => {
                  await api(`/api/activities/${activity.id}`, { method: "PATCH", body: values });
                  setEditingId(null);
                  load();
                }}
              />
            </li>
          ) : (
            <li key={activity.id} className="card">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium capitalize">{activity.type}</span>
                {activity.source !== "manual" && (
                  <span className={`rounded px-1.5 py-0.5 text-xs ${SOURCE_BADGE[activity.source]}`}>{activity.source}</span>
                )}
                <span className="text-zinc-500">{formatDateTime(activity.occurredAt)}</span>
                <span className="ml-auto flex gap-1">
                  <button className="btn px-2 py-1 text-xs" onClick={() => setEditingId(activity.id)}>Edit</button>
                  <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => remove(activity.id)}>Delete</button>
                </span>
              </div>
              {activity.body && <p className="mt-2 whitespace-pre-wrap">{activity.body}</p>}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

type ActivityValues = { type: string; body: string; occurredAt: string };

/** Form for a new entry (no `activity`) or for editing one. */
function ActivityEditor({
  activity,
  onSave,
  onCancel,
}: {
  activity?: ActivityJson;
  onSave: (values: ActivityValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [type, setType] = useState(activity?.type ?? "note");
  const [body, setBody] = useState(activity?.body ?? "");
  // Empty = "now" for a new entry.
  const [when, setWhen] = useState(activity ? toDateTimeInput(activity.occurredAt) : "");
  // New entries hide the date box and save "now"; tap "change" to back-date one.
  const [pickTime, setPickTime] = useState(Boolean(activity));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSave({ type, body, occurredAt: when ? fromDateTimeInput(when) : new Date().toISOString() });
      if (!activity) {
        setBody("");
        setWhen("");
        setPickTime(false);
        setType("note");
      }
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-3">
      <div className="flex flex-wrap gap-2">
        <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Type">
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
        {pickTime ? (
          <input
            type="datetime-local"
            className="input w-auto"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            aria-label="When"
            title="Leave empty for now"
          />
        ) : (
          <span className="muted self-center text-sm">
            Time: now ·{" "}
            <button type="button" className="underline" onClick={() => setPickTime(true)}>
              change
            </button>
          </span>
        )}
      </div>
      <textarea
        className="input min-h-20"
        placeholder={activity ? "" : "What happened?"}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        required
      />
      {error && <p className="error-text">{error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : activity ? "Save" : "Add to log"}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
