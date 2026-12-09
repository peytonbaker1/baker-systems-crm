"use client";
// /capture: talk (phone keyboard mic) or type after a meeting -> Claude proposes
// CRM entries -> review and edit everything -> confirm.
// Nothing is saved until Confirm, and saving goes through the normal API routes.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ACTIVITY_TYPES, type Contact } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";
import type { CaptureProposal } from "@/services/capture.service";

type ContactFields = CaptureProposal["contact"];

const FIELDS: { key: Exclude<keyof ContactFields, "kind" | "custom">; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "companyName", label: "Company" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "addressLine", label: "Street address" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "zip", label: "ZIP" },
];

export default function CapturePage() {
  const [text, setText] = useState("");
  const [proposal, setProposal] = useState<CaptureProposal | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // null = still asking the server whether this account may use AI capture.
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ allowed: boolean }>("/api/capture")
      .then((data) => setAllowed(data.allowed))
      .catch(() => setAllowed(false));
  }, []);

  async function processText(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api<{ proposal: CaptureProposal }>("/api/capture", { method: "POST", body: { text } });
      setProposal(data.proposal);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  if (proposal) {
    return <Review initial={proposal} onBack={() => setProposal(null)} />;
  }

  if (allowed === null) {
    return <p className="muted">Loading…</p>;
  }

  // Friendly notice only. The real lock is on the server: POST /api/capture
  // returns 403 for this account even if someone calls it directly.
  if (!allowed) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Capture</h1>
        <p className="text-lg">AI capture is in private pilot.</p>
        <p className="muted">
          After a meeting you talk or type, and Claude turns it into a contact, an activity entry and a
          follow-up task for you to review. It&apos;s open to a few pilot accounts for now. Everything
          else in the CRM works as usual.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={processText} className="space-y-4">
      <h1 className="text-2xl font-bold">Capture</h1>
      <p className="muted">
        Just met with someone? Tap the text box, then the microphone on your phone&apos;s keyboard, and talk:
        who they are, how to reach them, what you discussed, and any follow-up.
      </p>
      <textarea
        className="input min-h-64 text-lg"
        placeholder="e.g. Just met John and Jill Doe at 12 Oak St in Greenville. Phone 864-555-1234. They want new gutters, budget around 3 grand. Call them back Friday with a quote."
        value={text}
        onChange={(e) => setText(e.target.value)}
        required
      />
      {error && <p className="error-text">{error}</p>}
      <button className="btn btn-primary btn-big w-full" disabled={busy || !text.trim()}>
        {busy ? "Thinking…" : "Process"}
      </button>
    </form>
  );
}

function Review({ initial, onBack }: { initial: CaptureProposal; onBack: () => void }) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactFields>(initial.contact);
  const [customText, setCustomText] = useState(
    Object.entries(initial.contact.custom).map(([k, v]) => `${k}: ${v}`).join("\n"),
  );
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [activityType, setActivityType] = useState(initial.activity.type);
  const [activityBody, setActivityBody] = useState(initial.activity.body);
  const [wantFollowUp, setWantFollowUp] = useState(initial.followUp !== null);
  const [followTitle, setFollowTitle] = useState(initial.followUp?.title ?? "");
  const [followDays, setFollowDays] = useState(String(initial.followUp?.dueInDays ?? 1));
  // "new" or the id of an existing contact. Default to the strongest match if it's the same email/phone.
  const strong = initial.matches.find((m) => m.reason === "same email" || m.reason === "same phone");
  const [target, setTarget] = useState<string>(strong?.id ?? "new");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const setField = (key: keyof ContactFields, value: string) => setContact((c) => ({ ...c, [key]: value }));

  // "budget: 3000" lines -> { budget: "3000" }
  function parseCustom(): Record<string, string> {
    return Object.fromEntries(
      customText
        .split("\n")
        .map((line) => {
          const colon = line.indexOf(":");
          return colon === -1 ? ["", ""] : [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
        })
        .filter(([key, value]) => key && value)
        .map(([key, value]) => [key.replace(/\s+/g, "_").toLowerCase(), value]),
    );
  }

  async function confirm() {
    setError("");
    setBusy(true);
    try {
      const custom = parseCustom();
      const fields = { ...contact, custom: undefined };
      let contactId: string;

      if (target === "new") {
        const created = await api<{ contact: Json<Contact> }>("/api/contacts", {
          method: "POST",
          body: { ...fields, notes, custom },
        });
        contactId = created.contact.id;
      } else {
        // Existing contact: only fill in details it doesn't have yet; add notes below its old notes.
        contactId = target;
        const { contact: existing } = await api<{ contact: Json<Contact> }>(`/api/contacts/${target}`);
        const changes: Record<string, unknown> = {};
        for (const { key } of FIELDS) {
          if (key !== "name" && !existing[key] && fields[key]) changes[key] = fields[key];
        }
        if (notes.trim()) changes.notes = existing.notes ? `${existing.notes}\n\n${notes}` : notes;
        if (Object.keys(custom).length) changes.custom = { ...existing.custom, ...custom };
        if (Object.keys(changes).length) {
          await api(`/api/contacts/${target}`, { method: "PATCH", body: changes });
        }
      }

      await api(`/api/contacts/${contactId}/activities`, {
        method: "POST",
        body: { type: activityType, body: activityBody, source: "ai", meta: { transcript: initial.transcript, via: "voice capture" } },
      });

      if (wantFollowUp && followTitle.trim()) {
        const due = new Date();
        due.setDate(due.getDate() + Number(followDays || 0));
        due.setHours(17, 0, 0, 0);
        await api("/api/tasks", {
          method: "POST",
          body: { title: followTitle, dueAt: due.toISOString(), contactId, source: "ai" },
        });
      }

      router.push(`/contacts/${contactId}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Review</h1>
        <button className="btn" onClick={onBack}>← Edit text</button>
      </div>
      <p className="muted">Claude&apos;s suggestion. Fix anything that&apos;s wrong. Nothing is saved until you press Confirm.</p>

      <section className="card space-y-3">
        <h2 className="font-semibold">Save to</h2>
        <label className="flex items-center gap-2">
          <input type="radio" name="target" checked={target === "new"} onChange={() => setTarget("new")} />
          Create new contact
        </label>
        {initial.matches.map((match) => (
          <label key={match.id} className="flex items-center gap-2">
            <input type="radio" name="target" checked={target === match.id} onChange={() => setTarget(match.id)} />
            <span>Add to existing: <strong>{match.name}</strong> <span className="muted">({match.reason})</span></span>
          </label>
        ))}
        {initial.matches.length === 0 && <p className="muted">No existing contacts look like a match.</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Contact {target !== "new" && <span className="muted font-normal">(only empty details on the existing contact get filled in)</span>}</h2>
        <div>
          <label className="label" htmlFor="cap-kind">Kind</label>
          <select id="cap-kind" className="input" value={contact.kind} onChange={(e) => setField("kind", e.target.value)}>
            <option value="person">Person</option>
            <option value="company">Company</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <div key={field.key}>
              <label className="label" htmlFor={`cap-${field.key}`}>{field.label}</label>
              <input id={`cap-${field.key}`} className="input" value={contact[field.key] ?? ""} onChange={(e) => setField(field.key, e.target.value)} />
            </div>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="cap-custom">Extra details (one per line, &quot;label: value&quot;)</label>
          <textarea id="cap-custom" className="input min-h-16" value={customText} onChange={(e) => setCustomText(e.target.value)} placeholder="budget: 3000" />
        </div>
        <div>
          <label className="label" htmlFor="cap-notes">Notes</label>
          <textarea id="cap-notes" className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Activity log entry</h2>
        <select className="input" value={activityType} onChange={(e) => setActivityType(e.target.value)} aria-label="Activity type">
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
        <textarea className="input min-h-28" value={activityBody} onChange={(e) => setActivityBody(e.target.value)} aria-label="Summary" />
      </section>

      <section className="card space-y-3">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={wantFollowUp} onChange={(e) => setWantFollowUp(e.target.checked)} />
          Add a follow-up task
        </label>
        {wantFollowUp && (
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <input className="input" value={followTitle} onChange={(e) => setFollowTitle(e.target.value)} aria-label="Task title" placeholder="Task" />
            <label className="flex items-center gap-2 text-sm">
              in <input type="number" min={0} className="input" value={followDays} onChange={(e) => setFollowDays(e.target.value)} aria-label="Days from today" /> days
            </label>
          </div>
        )}
      </section>

      {error && <p className="error-text">{error}</p>}
      <button className="btn btn-primary btn-big w-full" onClick={confirm} disabled={busy || !contact.name.trim()}>
        {busy ? "Saving…" : "Confirm and save"}
      </button>
    </div>
  );
}
