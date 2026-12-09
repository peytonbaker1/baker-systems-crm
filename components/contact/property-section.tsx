"use client";
// Properties section on a contact's profile: look up public parcel records by
// address, pick the right match, and save it. Each saved property shows an
// overview, ownership & financial details, and a parcel map, with its source,
// retrieval date and disclaimers. Missing values say "Not available".
import { useCallback, useEffect, useState } from "react";
import type { ParcelRecord } from "@/lib/property/types";
import { api, type Json } from "@/lib/client-api";
import { formatDate, formatPlainDate } from "@/lib/format";
import type { LookupResult, PropertyWithSource } from "@/services/properties.service";
import { ParcelMap } from "./parcel-map";

type PropertyJson = Json<PropertyWithSource>;

export function PropertySection({ contactId, defaultAddress }: { contactId: string; defaultAddress: string }) {
  const [list, setList] = useState<PropertyJson[] | null>(null);
  const [error, setError] = useState("");
  const [showLookup, setShowLookup] = useState(false);

  const load = useCallback(() => {
    api<{ properties: PropertyJson[] }>(`/api/contacts/${contactId}/properties`)
      .then((data) => setList(data.properties))
      .catch((err) => setError(err.message));
  }, [contactId]);

  useEffect(load, [load]);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Properties</h2>
        <button className="btn" onClick={() => setShowLookup((v) => !v)}>{showLookup ? "Close" : "Look up property"}</button>
      </div>

      {showLookup && (
        <LookupForm
          contactId={contactId}
          defaultAddress={defaultAddress}
          onSaved={() => {
            setShowLookup(false);
            load();
          }}
        />
      )}

      {error && <p className="error-text">{error}</p>}
      {list?.length === 0 && !showLookup && <p className="muted">No properties yet. Look one up by address.</p>}

      {list?.map((property) => (
        <PropertyCard
          key={property.id}
          property={property}
          onChanged={(updated) => setList((current) => current?.map((p) => (p.id === updated.id ? updated : p)) ?? null)}
          onRemoved={() => setList((current) => current?.filter((p) => p.id !== property.id) ?? null)}
        />
      ))}
    </section>
  );
}

// ---- Look up: type an address, see matches, save one ----

function LookupForm({ contactId, defaultAddress, onSaved }: { contactId: string; defaultAddress: string; onSaved: () => void }) {
  const [address, setAddress] = useState(defaultAddress);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savingId, setSavingId] = useState("");

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    try {
      setResult(await api<LookupResult>(`/api/contacts/${contactId}/properties/lookup`, { method: "POST", body: { address } }));
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function save(candidate: ParcelRecord) {
    if (!result) return;
    setError("");
    setSavingId(candidate.parcelId);
    try {
      await api(`/api/contacts/${contactId}/properties`, {
        method: "POST",
        body: { provider: result.provider, parcelId: candidate.parcelId, addressQuery: address },
      });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSavingId("");
    }
  }

  return (
    <div className="card space-y-3">
      <form onSubmit={search} className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="property-address">Property address</label>
        <input
          id="property-address"
          className="input min-w-0 flex-1"
          placeholder="e.g. 206 S Main St"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
        />
        <button className="btn btn-primary" disabled={busy}>{busy ? "Searching…" : "Search"}</button>
      </form>
      <p className="muted">Searches public records by the property&apos;s street address. Pick the right match to save it.</p>

      {error && <p className="error-text">{error}</p>}

      {result?.warning && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{result.warning}</p>}

      {result && result.candidates.length === 0 && (
        <p className="text-sm">No parcels found for that address. {result.coverageNote}</p>
      )}

      {result && result.candidates.length > 0 && (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200">
          {result.candidates.map((c) => (
            <li key={c.parcelId} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">{c.situsAddress ?? "No street address on record"}</p>
                <p className="text-zinc-600">{c.ownerName ?? "Owner not listed"}</p>
                <p className="text-xs text-zinc-500">
                  PIN {c.parcelId}
                  {c.subdivision && ` · ${c.subdivision}`}
                  {c.acres !== null && ` · ${c.acres} ac`}
                </p>
              </div>
              <button className="btn px-3 py-1" disabled={savingId !== ""} onClick={() => save(c)}>
                {savingId === c.parcelId ? "Saving…" : "Save"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {result && result.candidates.length >= 10 && (
        <p className="muted">Showing the first 10 matches. Add the house number to narrow it down.</p>
      )}
    </div>
  );
}

// ---- One saved property ----

const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const moneyCents = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD" });
// Deeds often record a token price ($1, $10) for gifts and transfers between family or companies.
const salePrice = (n: number) => (n < 1000 ? `${money(n)} (nominal, likely not a market sale)` : money(n));

/** A label and value; null shows a grey "Not available" so it's never mistaken for a real value. */
function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="contents">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="whitespace-pre-line">{value ?? <span className="italic text-zinc-400">Not available</span>}</dd>
    </div>
  );
}

function PropertyCard({
  property: p,
  onChanged,
  onRemoved,
}: {
  property: PropertyJson;
  onChanged: (updated: PropertyJson) => void;
  onRemoved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setError("");
    setBusy(true);
    try {
      const data = await api<{ property: PropertyJson }>(`/api/properties/${p.id}/refresh`, { method: "POST" });
      onChanged(data.property);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function remove() {
    if (!confirm("Remove this property from the contact?")) return;
    try {
      await api(`/api/properties/${p.id}`, { method: "DELETE" });
      onRemoved();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const bathText =
    p.baths === null && p.halfBaths === null ? null : `${p.baths ?? 0} full${p.halfBaths ? `, ${p.halfBaths} half` : ""}`;

  return (
    <article className="card space-y-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{p.situsAddress ?? "No street address on record"}</h3>
          <p className="text-xs text-zinc-500">PIN {p.parcelId}</p>
        </div>
        <button className="btn px-2 py-1 text-xs" onClick={refresh} disabled={busy}>{busy ? "Refreshing…" : "Refresh"}</button>
        <button className="btn btn-danger px-2 py-1 text-xs" onClick={remove}>Remove</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="mb-1 text-sm font-semibold">Overview</h4>
          <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1 text-sm">
            <Field label="Acres" value={p.acres !== null ? String(p.acres) : null} />
            <Field label="Square feet" value={p.sqft !== null ? p.sqft.toLocaleString() : null} />
            <Field label="Bedrooms" value={p.beds !== null ? String(p.beds) : null} />
            <Field label="Bathrooms" value={bathText} />
            <Field label="Year built" value={p.yearBuilt !== null ? String(p.yearBuilt) : null} />
            <Field label="Subdivision" value={p.subdivision} />
            <Field label="Land use code" value={p.landUse} />
          </dl>
        </div>
        <div>
          <h4 className="mb-1 text-sm font-semibold">Ownership &amp; financial</h4>
          <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1 text-sm">
            <Field label="Owner" value={p.ownerName} />
            <Field label="Owner mailing address" value={p.ownerMailing} />
            <Field label="Last deed date" value={p.lastSaleDate ? formatPlainDate(p.lastSaleDate) : null} />
            <Field label="Last sale price" value={p.lastSalePrice !== null ? salePrice(p.lastSalePrice) : null} />
            <Field label="Taxable market value" value={p.taxableMarketValue !== null ? money(p.taxableMarketValue) : null} />
            <Field label="Fair market value" value={p.fairMarketValue !== null ? money(p.fairMarketValue) : null} />
            <Field label="Total tax" value={p.totalTax !== null ? moneyCents(p.totalTax) : null} />
          </dl>
        </div>
      </div>

      {p.geometry ? <ParcelMap geometry={p.geometry} /> : <p className="muted">No parcel outline available to map.</p>}

      {error && <p className="error-text">{error}</p>}

      <footer className="space-y-1 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
        <p>
          Source: {p.sourceName} · Retrieved {formatDate(p.fetchedAt)}
        </p>
        <p>
          Values are county tax-record figures, not an appraisal, and may lag the market. SC assessed value is not
          shown. Parcel lines are approximate GIS boundaries, not a survey. The owner mailing address is where the tax
          bill goes, which may not be the property.
        </p>
      </footer>
    </article>
  );
}
