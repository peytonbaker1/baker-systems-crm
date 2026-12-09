"use client";
// Your notes on one property (add / edit / delete). These are yours, stored apart
// from the public parcel record.
import { useState } from "react";
import type { PropertyNote } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";
import { formatDateTime } from "@/lib/format";

type NoteJson = Json<PropertyNote>;

export function PropertyNotes({
  propertyId,
  notes,
  onChange,
}: {
  propertyId: string;
  notes: NoteJson[];
  onChange: (notes: NoteJson[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { note } = await api<{ note: NoteJson }>(`/api/properties/${propertyId}/notes`, { method: "POST", body: { body: draft } });
      onChange([note, ...notes]);
      setDraft("");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <h4 className="font-semibold">Your notes</h4>
      <form onSubmit={add} className="space-y-2">
        <textarea
          className="input min-h-16"
          placeholder="e.g. Roof replaced 2019. Wants to sell in spring."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          required
        />
        <button className="btn btn-primary" disabled={busy || !draft.trim()}>{busy ? "Saving…" : "Add note"}</button>
      </form>
      {error && <p className="error-text">{error}</p>}
      {notes.length === 0 && <p className="muted">No notes yet.</p>}
      <ul className="space-y-2">
        {notes.map((note) => (
          <NoteItem
            key={note.id}
            note={note}
            onSaved={(saved) => onChange(notes.map((n) => (n.id === saved.id ? saved : n)))}
            onDeleted={() => onChange(notes.filter((n) => n.id !== note.id))}
          />
        ))}
      </ul>
    </div>
  );
}

function NoteItem({ note, onSaved, onDeleted }: { note: NoteJson; onSaved: (n: NoteJson) => void; onDeleted: () => void }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(note.body);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const { note: saved } = await api<{ note: NoteJson }>(`/api/property-notes/${note.id}`, { method: "PATCH", body: { body } });
      onSaved(saved);
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove() {
    if (!confirm("Delete this note?")) return;
    try {
      await api(`/api/property-notes/${note.id}`, { method: "DELETE" });
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <li className="rounded-md border border-zinc-200 px-3 py-2 text-sm">
      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <textarea className="input min-h-16" value={body} onChange={(e) => setBody(e.target.value)} required />
          <div className="flex gap-2">
            <button className="btn btn-primary px-3 py-1">Save</button>
            <button type="button" className="btn px-3 py-1" onClick={() => { setBody(note.body); setEditing(false); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <p className="whitespace-pre-wrap">{note.body}</p>
          <div className="mt-1 flex items-center gap-3 text-xs text-zinc-500">
            <span>{formatDateTime(note.createdAt)}{note.updatedAt !== note.createdAt && " (edited)"}</span>
            <button className="underline" onClick={() => setEditing(true)}>Edit</button>
            <button className="text-red-700 underline" onClick={remove}>Delete</button>
          </div>
        </>
      )}
      {error && <p className="error-text mt-2">{error}</p>}
    </li>
  );
}
