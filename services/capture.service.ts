// Voice capture: turn dictated text into a PROPOSAL for Peyton to review.
// Saves nothing. Saving happens later, through the normal contacts/activities/tasks
// API routes, only after he confirms on the review screen.
import type { Contact } from "@/drizzle/schema";
import { extractFromTranscript } from "@/providers/anthropic";
import { contactsService } from "./contacts.service";

export type ContactMatch = { id: string; name: string; reason: string };

export type CaptureProposal = {
  contact: {
    kind: "person" | "company";
    name: string;
    companyName: string | null;
    phone: string | null;
    email: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    custom: Record<string, string>;
  };
  notes: string | null;
  activity: { type: string; body: string };
  followUp: { title: string; dueInDays: number } | null;
  matches: ContactMatch[]; // existing contacts this might be about
  transcript: string;
};

// ---- Matching (plain code, no AI) ----

const digitsOnly = (value: string | null) => (value ?? "").replace(/\D/g, "").slice(-10);
const lower = (value: string | null) => (value ?? "").trim().toLowerCase();
const nameWords = (value: string) =>
  lower(value)
    .split(/[^a-z0-9']+/)
    .filter((word) => word.length >= 3 && !["and", "the", "mrs", "llc", "inc"].includes(word));

/** Existing contacts that might be the same person, strongest reason first. */
export function findMatches(contacts: Contact[], proposed: CaptureProposal["contact"]): ContactMatch[] {
  const email = lower(proposed.email);
  const phone = digitsOnly(proposed.phone);
  const name = lower(proposed.name);
  const words = nameWords(proposed.name);

  const scored = contacts.flatMap((contact) => {
    if (email && lower(contact.email) === email) return [{ contact, score: 4, reason: "same email" }];
    if (phone.length >= 7 && digitsOnly(contact.phone) === phone) return [{ contact, score: 3, reason: "same phone" }];
    if (name && lower(contact.name) === name) return [{ contact, score: 2, reason: "same name" }];
    const shared = nameWords(contact.name).filter((word) => words.includes(word));
    if (shared.length > 0) return [{ contact, score: 1, reason: `name shares "${shared[0]}"` }];
    return [];
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ contact, reason }) => ({ id: contact.id, name: contact.name, reason }));
}

export const captureService = {
  async propose(userId: string, transcript: string): Promise<CaptureProposal> {
    const extraction = await extractFromTranscript(transcript);
    const c = extraction.contact;

    const contact: CaptureProposal["contact"] = {
      kind: c.kind,
      name: c.name.trim(),
      companyName: c.company_name,
      phone: c.phone,
      email: c.email,
      addressLine: c.address_line,
      city: c.city,
      state: c.state,
      zip: c.zip,
      custom: Object.fromEntries(c.custom.map(({ key, value }) => [key, value])),
    };

    const myContacts = await contactsService.listAll(userId);
    return {
      contact,
      notes: extraction.notes,
      activity: { type: extraction.activity.type, body: extraction.activity.summary },
      followUp: extraction.follow_up ? { title: extraction.follow_up.title, dueInDays: extraction.follow_up.due_in_days } : null,
      matches: findMatches(myContacts, contact),
      transcript,
    };
  },
};
