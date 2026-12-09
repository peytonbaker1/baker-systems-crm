"use client";
// /contacts/new: create a contact, then go to its profile.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContactForm } from "@/components/contact-form";

export default function NewContactPage() {
  const router = useRouter();
  return (
    <div className="space-y-4">
      <Link href="/contacts" className="text-sm text-blue-700">← Contacts</Link>
      <h1 className="text-2xl font-bold">New contact</h1>
      <div className="card">
        <ContactForm onSaved={(contact) => router.push(`/contacts/${contact.id}`)} onCancel={() => router.push("/contacts")} />
      </div>
    </div>
  );
}
