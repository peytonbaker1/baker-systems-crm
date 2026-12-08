"use client";
// A list of tasks with add, mark done / reopen, edit and delete.
// Used on /tasks (all open tasks) and on a contact's profile (that contact's open tasks).
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type Json } from "@/lib/client-api";
import { formatDate, fromDateTimeInput, toDateInput } from "@/lib/format";
import type { TaskWithContact } from "@/services/tasks.service";

type TaskJson = Json<TaskWithContact>;

export function TaskList({
  contactId,
  showDone = false,
  refreshKey,
}: {
  contactId?: string; // only this contact's tasks, and new tasks get linked to it
  showDone?: boolean; // include finished tasks
  refreshKey?: number;
}) {
  const [tasks, setTasks] = useState<TaskJson[] | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = new URLSearchParams();
    if (!showDone) query.set("status", "open");
    if (contactId) query.set("contactId", contactId);
    api<{ tasks: TaskJson[] }>(`/api/tasks?${query}`)
      .then((data) => setTasks(data.tasks))
      .catch((err) => setError(err.message));
  }, [contactId, showDone]);

  useEffect(load, [load, refreshKey]);

  // Run an API call, then reload the list (or show the error).
  async function act(call: () => Promise<unknown>) {
    setError("");
    try {
      await call();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    await act(() =>
      api("/api/tasks", {
        method: "POST",
        // A date-only due date means "by the end of that day", local time.
        body: { title, dueAt: due ? fromDateTimeInput(`${due}T17:00`) : null, contactId: contactId ?? null },
      }),
    );
    setTitle("");
    setDue("");
  }

  const isOverdue = (task: TaskJson) => task.status === "open" && task.dueAt !== null && new Date(task.dueAt) < new Date();

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input className="input min-w-0 flex-1" placeholder="New task…" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <input type="date" className="input w-auto" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        <button className="btn btn-primary">Add</button>
      </form>

      {error && <p className="error-text">{error}</p>}
      {tasks === null && !error && <p className="muted">Loading…</p>}
      {tasks?.length === 0 && <p className="muted">No open tasks.</p>}

      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white empty:hidden">
        {tasks?.map((task) =>
          editingId === task.id ? (
            <li key={task.id} className="p-3">
              <TaskEditor
                task={task}
                onCancel={() => setEditingId(null)}
                onSave={(values) =>
                  act(async () => {
                    await api(`/api/tasks/${task.id}`, { method: "PATCH", body: values });
                    setEditingId(null);
                  })
                }
              />
            </li>
          ) : (
            <li key={task.id} className="flex items-start gap-3 p-3">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={task.status === "done"}
                onChange={() =>
                  act(() => api(`/api/tasks/${task.id}`, { method: "PATCH", body: { status: task.status === "done" ? "open" : "done" } }))
                }
                aria-label="Done"
              />
              <div className="min-w-0 flex-1">
                <p className={task.status === "done" ? "text-zinc-400 line-through" : ""}>{task.title}</p>
                <p className="text-xs text-zinc-500">
                  {task.dueAt && <span className={isOverdue(task) ? "font-semibold text-red-700" : ""}>Due {formatDate(task.dueAt)}</span>}
                  {task.dueAt && !contactId && task.contactName && " · "}
                  {!contactId && task.contactName && task.contactId && (
                    <Link href={`/contacts/${task.contactId}`} className="text-blue-700">{task.contactName}</Link>
                  )}
                  {task.source !== "manual" && <span> · {task.source}</span>}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button className="btn px-2 py-1 text-xs" onClick={() => setEditingId(task.id)}>Edit</button>
                <button
                  className="btn btn-danger px-2 py-1 text-xs"
                  onClick={() => confirm("Delete this task?") && act(() => api(`/api/tasks/${task.id}`, { method: "DELETE" }))}
                >
                  Delete
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function TaskEditor({
  task,
  onSave,
  onCancel,
}: {
  task: TaskJson;
  onSave: (values: { title: string; dueAt: string | null }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.dueAt ? toDateInput(task.dueAt) : "");
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title, dueAt: due ? fromDateTimeInput(`${due}T17:00`) : null });
      }}
    >
      <input className="input min-w-0 flex-1" value={title} onChange={(e) => setTitle(e.target.value)} required aria-label="Title" />
      <input type="date" className="input w-auto" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
      <button className="btn btn-primary">Save</button>
      <button type="button" className="btn" onClick={onCancel}>Cancel</button>
    </form>
  );
}
