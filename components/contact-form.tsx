"use client";
// Create or edit a contact. Used by /contacts/new and the profile's Edit button.
import { useState } from "react";
import type { Contact } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";

type ContactJson = Json<Contact>;

const TEXT_FIELDS = [
  { key: "companyName", label: "Company", autoComplete: "organization" },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
  { key: "email", label: "Email", type: "email", autoComplete: "email" },
  { key: "addressLine", label: "Street address", autoComplete: "street-address" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "state", label: "State", autoComplete: "address-level1" },
  { key: "zip", label: "ZIP", autoComplete: "postal-code" },
] as const;

type FormValues = {
  kind: "person" | "company";
  name: string;
  notes: string;
} & Record<(typeof TEXT_FIELDS)[number]["key"], string>;

function startingValues(contact?: ContactJson): FormValues {
  return {
    kind: contact?.kind ?? "person",
    name: contact?.name ?? "",
    companyName: contact?.companyName ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    addressLine: contact?.addressLine ?? "",
    city: contact?.city ?? "",
    state: contact?.state ?? "",
    zip: contact?.zip ?? "",
    notes: contact?.notes ?? "",
  };
}

export function ContactForm({
  contact,
  onSaved,
  onCancel,
}: {
  contact?: ContactJson; // given = edit, missing = create
  onSaved: (contact: ContactJson) => void;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<FormValues>(() => startingValues(contact));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function set(key: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = contact
        ? await api<{ contact: ContactJson }>(`/api/contacts/${contact.id}`, { method: "PATCH", body: values })
        : await api<{ contact: ContactJson }>("/api/contacts", { method: "POST", body: values });
      onSaved(result.contact);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label className="label" htmlFor="name">Name *</label>
          <input id="name" className="input" required value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. John & Jill Doe" />
        </div>
        <div>
          <label className="label" htmlFor="kind">Kind</label>
          <select id="kind" className="input" value={values.kind} onChange={(e) => set("kind", e.target.value)}>
            <option value="person">Person</option>
            <option value="company">Company</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {TEXT_FIELDS.map((field) => (
          <div key={field.key}>
            <label className="label" htmlFor={field.key}>{field.label}</label>
            <input
              id={field.key}
              className="input"
              type={"type" in field ? field.type : "text"}
              autoComplete={field.autoComplete}
              value={values[field.key]}
              onChange={(e) => set(field.key, e.target.value)}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="label" htmlFor="notes">Notes</label>
        <textarea id="notes" className="input min-h-28" value={values.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : contact ? "Save changes" : "Create contact"}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        )}
      </div>
    </form>
  );
}
