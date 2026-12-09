"use client";
// /contacts/:id: a contact's profile. Details (edit/delete), research reports, properties,
// open tasks, and the activity log.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActivityLog } from "@/components/contact/activity-log";
import { PropertySection } from "@/components/contact/property-section";
import { ResearchSection } from "@/components/contact/research-section";
import { ContactForm } from "@/components/contact-form";
import { TaskList } from "@/components/task-list";
import type { Contact } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";

type ContactJson = Json<Contact>;

export default function ContactProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [contact, setContact] = useState<ContactJson | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api<{ contact: ContactJson }>(`/api/contacts/${id}`)
      .then((data) => setContact(data.contact))
      .catch((err) => setError(err.message));
  }, [id]);

  async function remove() {
    if (!contact || !confirm(`Delete ${contact.name}? Their activity log, research reports and properties are deleted too.`)) return;
    try {
      await api(`/api/contacts/${id}`, { method: "DELETE" });
      router.push("/contacts");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error && !contact) {
    return (
      <div className="space-y-4">
        <Link href="/contacts" className="text-sm text-blue-700">← Contacts</Link>
        <p className="error-text">{error}</p>
      </div>
    );
  }
  if (!contact) return <p className="muted">Loading…</p>;

  const address = [contact.addressLine, [contact.city, contact.state].filter(Boolean).join(", "), contact.zip]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link href="/contacts" className="text-sm text-blue-700">← Contacts</Link>
        {editing ? (
          <div className="card">
            <ContactForm
              contact={contact}
              onSaved={(saved) => {
                setContact(saved);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="card space-y-3">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold">{contact.name}</h1>
                {contact.companyName && <p className="text-zinc-600">{contact.companyName}</p>}
              </div>
              <button className="btn" onClick={() => setEditing(true)}>Edit</button>
              <button className="btn btn-danger" onClick={remove}>Delete</button>
            </div>
            <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[6rem_1fr]">
              {contact.phone && (<><dt className="text-zinc-500">Phone</dt><dd><a href={`tel:${contact.phone}`} className="text-blue-700">{contact.phone}</a></dd></>)}
              {contact.email && (<><dt className="text-zinc-500">Email</dt><dd><a href={`mailto:${contact.email}`} className="break-all text-blue-700">{contact.email}</a></dd></>)}
              {address && (<><dt className="text-zinc-500">Address</dt><dd>{address}</dd></>)}
              {Object.entries(contact.custom ?? {}).map(([key, value]) => (
                <div key={key} className="contents"><dt className="capitalize text-zinc-500">{key.replace(/_/g, " ")}</dt><dd>{String(value)}</dd></div>
              ))}
            </dl>
            {contact.notes && <p className="whitespace-pre-wrap border-t border-zinc-100 pt-3 text-sm">{contact.notes}</p>}
          </div>
        )}
        {error && <p className="error-text">{error}</p>}
      </div>

      <ResearchSection contactId={contact.id} />

      <PropertySection contactId={contact.id} contactHasAddress={Boolean(contact.addressLine)} />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Open tasks</h2>
        <TaskList contactId={contact.id} />
      </section>

      <ActivityLog contactId={contact.id} />
    </div>
  );
}
