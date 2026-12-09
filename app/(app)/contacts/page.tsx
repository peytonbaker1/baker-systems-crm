"use client";
// /contacts: list of the signed-in user's contacts, with search.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Contact } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";

export default function ContactsPage() {
  const [search, setSearch] = useState("");
  const [contacts, setContacts] = useState<Json<Contact>[] | null>(null);
  const [error, setError] = useState("");

  // Reload whenever the search box changes (after a short pause in typing).
  useEffect(() => {
    const timer = setTimeout(() => {
      api<{ contacts: Json<Contact>[] }>(`/api/contacts?q=${encodeURIComponent(search)}`)
        .then((data) => setContacts(data.contacts))
        .catch((err) => setError(err.message));
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Contacts</h1>
        <Link href="/contacts/new" className="btn btn-primary">+ New contact</Link>
      </div>

      <input
        className="input"
        type="search"
        placeholder="Search name, company, email or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {error && <p className="error-text">{error}</p>}
      {contacts === null && !error && <p className="muted">Loading…</p>}
      {contacts?.length === 0 && (
        <p className="card muted">{search ? "No contacts match that search." : "No contacts yet. Add your first one."}</p>
      )}

      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white">
        {contacts?.map((contact) => (
          <li key={contact.id}>
            <Link href={`/contacts/${contact.id}`} className="block px-4 py-3 hover:bg-zinc-50">
              <span className="font-medium">{contact.name}</span>
              {contact.kind === "company" && <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600">company</span>}
              <span className="block text-sm text-zinc-500">
                {[contact.companyName, contact.phone, contact.email].filter(Boolean).join(" · ") || "No details yet"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
