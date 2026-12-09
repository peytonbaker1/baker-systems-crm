"use client";
// Properties on a contact's profile: one tab per property (current home first),
// and a last tab "+ Add address". Each tab shows the public parcel record (if
// linked), Refresh, your notes, edit label/type/address, and remove.
import { useCallback, useEffect, useState } from "react";
import { PROPERTY_TYPES, type PropertyNote, type PropertyType } from "@/drizzle/schema";
import { api, type Json } from "@/lib/client-api";
import type { ParcelView } from "@/services/parcel-records.service";
import type { PropertyView } from "@/services/properties.service";
import { ParcelDetails } from "./parcel-details";
import { ParcelPicker, type ParcelChoice } from "./parcel-picker";
import { PropertyNotes } from "./property-notes";

// As it arrives from the API: dates are strings, including inside the parcel and notes.
type PropertyJson = Omit<Json<PropertyView>, "parcel" | "notes"> & {
  parcel: Json<ParcelView> | null;
  notes: Json<PropertyNote>[];
};

const TYPE_LABELS: Record<PropertyType, string> = {
  current_home: "Current home",
  interested: "Interested",
  listing: "Listing",
  sold: "Sold",
};
const tabTitle = (p: PropertyJson) => p.label ?? TYPE_LABELS[p.type];

export function PropertySection({ contactId, contactHasAddress }: { contactId: string; contactHasAddress: boolean }) {
  const [list, setList] = useState<PropertyJson[] | null>(null);
  const [selected, setSelected] = useState<string | "add" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ properties: PropertyJson[] }>(`/api/contacts/${contactId}/properties`)
      .then((data) => {
        setList(data.properties);
        setSelected((current) => current ?? data.properties[0]?.id ?? null);
      })
      .catch((err) => setError(err.message));
  }, [contactId]);

  useEffect(load, [load]);

  // Tabs stay in server order (current home first); re-sort after edits change a type.
  function replace(updated: PropertyJson) {
    setList((current) => current?.map((p) => (p.id === updated.id ? updated : p)) ?? null);
  }
  function added(created: PropertyJson) {
    setList((current) => [...(current ?? []), created]);
    setSelected(created.id);
    load(); // pick up the server's ordering
  }

  async function useAsCurrentHome() {
    setError("");
    setBusy(true);
    try {
      const { property } = await api<{ property: PropertyJson }>(`/api/contacts/${contactId}/properties/current-home`, { method: "POST" });
      added(property);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  const hasCurrentHome = list?.some((p) => p.type === "current_home") ?? true;
  const current = list?.find((p) => p.id === selected) ?? null;
  const showAdd = selected === "add" || (list !== null && list.length === 0);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Properties</h2>
        {contactHasAddress && !hasCurrentHome && (
          <button className="btn" onClick={useAsCurrentHome} disabled={busy}>
            {busy ? "Adding…" : "Use contact address as current home"}
          </button>
        )}
      </div>
      {error && <p className="error-text">{error}</p>}

      {list && (
        <div className="flex gap-1 overflow-x-auto border-b border-zinc-200" role="tablist">
          {list.map((p) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={selected === p.id}
              onClick={() => setSelected(p.id)}
              className={`shrink-0 rounded-t-md border border-b-0 px-3 py-2 text-left text-sm ${
                selected === p.id && !showAdd ? "border-zinc-200 bg-white font-semibold" : "border-transparent text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              <span className="block">{tabTitle(p)}</span>
              <span className="block max-w-40 truncate text-xs font-normal text-zinc-500">{p.address}</span>
            </button>
          ))}
          <button
            role="tab"
            aria-selected={showAdd}
            onClick={() => setSelected("add")}
            className={`shrink-0 rounded-t-md border border-b-0 px-3 py-2 text-sm ${
              showAdd ? "border-zinc-200 bg-white font-semibold" : "border-transparent text-blue-700 hover:bg-zinc-100"
            }`}
          >
            + Add address
          </button>
        </div>
      )}

      {!list && !error && <p className="muted">Loading…</p>}

      {showAdd && list && (
        <AddProperty contactId={contactId} defaultType={hasCurrentHome ? "interested" : "current_home"} onCreated={added} />
      )}

      {!showAdd && current && (
        <PropertyTab
          key={current.id}
          contactId={contactId}
          property={current}
          onChanged={(updated) => {
            replace(updated);
            if (updated.type !== current.type) load();
          }}
          onRemoved={() => {
            setList((all) => all?.filter((p) => p.id !== current.id) ?? null);
            setSelected(list?.find((p) => p.id !== current.id)?.id ?? null);
          }}
        />
      )}
    </section>
  );
}

// ---- "+ Add address": look up -> confirm parcel (or save anyway) -> type/label -> save ----

function AddProperty({
  contactId,
  defaultType,
  onCreated,
}: {
  contactId: string;
  defaultType: PropertyType;
  onCreated: (p: PropertyJson) => void;
}) {
  const [choice, setChoice] = useState<ParcelChoice | null>(null);
  const [type, setType] = useState<PropertyType>(defaultType);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!choice) return;
    setError("");
    setBusy(true);
    try {
      const { property } = await api<{ property: PropertyJson }>(`/api/contacts/${contactId}/properties`, {
        method: "POST",
        body: { address: choice.address, type, label, parcel: choice.parcel },
      });
      onCreated(property);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!choice) {
    return (
      <div className="card space-y-2">
        <p className="muted">Type the property&apos;s street address and look it up in public records.</p>
        <ParcelPicker contactId={contactId} initialAddress="" allowNoParcel onChoose={setChoice} />
      </div>
    );
  }

  return (
    <form onSubmit={save} className="card space-y-3">
      <div className="rounded-md bg-zinc-50 px-3 py-2 text-sm">
        <p className="font-medium">{choice.address}</p>
        <p className="text-zinc-600">
          {choice.match
            ? `Parcel: ${choice.match.situsAddress ?? "no street address"} · PIN ${choice.match.parcelId}`
            : "No parcel linked (you can find one later)."}
        </p>
        <button type="button" className="text-xs text-blue-700 underline" onClick={() => setChoice(null)}>Change</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="property-type">Type</label>
          <select id="property-type" className="input" value={type} onChange={(e) => setType(e.target.value as PropertyType)}>
            {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="property-label">Label (optional)</label>
          <input id="property-label" className="input" placeholder="e.g. Lake house" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save property"}</button>
    </form>
  );
}

// ---- One property's tab ----

function PropertyTab({
  contactId,
  property: p,
  onChanged,
  onRemoved,
}: {
  contactId: string;
  property: PropertyJson;
  onChanged: (p: PropertyJson) => void;
  onRemoved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [finding, setFinding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function patch(body: object) {
    const { property } = await api<{ property: PropertyJson }>(`/api/properties/${p.id}`, { method: "PATCH", body });
    onChanged(property);
  }

  async function linkParcel(choice: ParcelChoice) {
    setError("");
    try {
      await patch({ parcel: choice.parcel });
      setFinding(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function refresh() {
    setError("");
    setRefreshing(true);
    try {
      const { property } = await api<{ property: PropertyJson }>(`/api/properties/${p.id}/refresh`, { method: "POST" });
      onChanged(property);
    } catch (err) {
      setError((err as Error).message);
    }
    setRefreshing(false);
  }

  async function remove() {
    if (!confirm(`Remove "${tabTitle(p)}" and its notes from this contact?`)) return;
    try {
      await api(`/api/properties/${p.id}`, { method: "DELETE" });
      onRemoved();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="card space-y-5">
      {editing ? (
        <EditProperty
          property={p}
          onSave={async (values) => {
            await patch(values);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold">{tabTitle(p)}</h3>
            <p className="text-sm text-zinc-600">
              {TYPE_LABELS[p.type]} · {p.address}
            </p>
          </div>
          <button className="btn px-2 py-1 text-xs" onClick={() => setEditing(true)}>Edit</button>
          <button className="btn btn-danger px-2 py-1 text-xs" onClick={remove}>Remove</button>
        </div>
      )}

      {error && <p className="error-text">{error}</p>}

      {p.parcel && !finding ? (
        <>
          <ParcelDetails parcel={p.parcel} onRefresh={refresh} refreshing={refreshing} />
          <button className="text-xs text-blue-700 underline" onClick={() => setFinding(true)}>Wrong parcel? Find a different one</button>
        </>
      ) : finding || !p.parcel ? (
        <div className="space-y-2 rounded-md border border-dashed border-zinc-300 p-3">
          {!finding ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1 text-zinc-600">No public parcel linked to this address.</span>
              <button className="btn" onClick={() => setFinding(true)}>Find parcel</button>
            </div>
          ) : (
            <>
              <ParcelPicker contactId={contactId} initialAddress={p.address} allowNoParcel={false} onChoose={linkParcel} />
              <button className="text-xs text-zinc-600 underline" onClick={() => setFinding(false)}>Cancel</button>
            </>
          )}
        </div>
      ) : null}

      <div className="border-t border-zinc-100 pt-4">
        <PropertyNotes propertyId={p.id} notes={p.notes} onChange={(notes) => onChanged({ ...p, notes })} />
      </div>
    </div>
  );
}

function EditProperty({
  property: p,
  onSave,
  onCancel,
}: {
  property: PropertyJson;
  onSave: (values: { address: string; label: string; type: PropertyType }) => Promise<void>;
  onCancel: () => void;
}) {
  const [address, setAddress] = useState(p.address);
  const [label, setLabel] = useState(p.label ?? "");
  const [type, setType] = useState<PropertyType>(p.type);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await onSave({ address, label, type });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="label" htmlFor="edit-address">Address</label>
        <input id="edit-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} required />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="edit-type">Type</label>
          <select id="edit-type" className="input" value={type} onChange={(e) => setType(e.target.value as PropertyType)}>
            {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="edit-label">Label (optional)</label>
          <input id="edit-label" className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
      </div>
      <p className="muted">Changing the address doesn&apos;t change the linked parcel. Use &quot;Find a different one&quot; for that.</p>
      {error && <p className="error-text">{error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary">Save</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
