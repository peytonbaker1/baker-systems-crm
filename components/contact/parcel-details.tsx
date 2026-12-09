"use client";
// The "property intelligence" block for one public parcel record: overview,
// ownership & financial, parcel map, source + retrieval date, and disclaimers.
// Missing values show a grey "Not available" so they're never mistaken for real values.
import type { Json } from "@/lib/client-api";
import { formatDate, formatPlainDate } from "@/lib/format";
import type { ParcelView } from "@/services/parcel-records.service";
import { ParcelMap } from "./parcel-map";

const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const moneyCents = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD" });
// Deeds often record a token price ($1, $10) for gifts and transfers between family or companies.
const salePrice = (n: number) => (n < 1000 ? `${money(n)} (nominal, likely not a market sale)` : money(n));

/** A label and value; null shows a grey "Not available". */
function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="contents">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="whitespace-pre-line">{value ?? <span className="italic text-zinc-400">Not available</span>}</dd>
    </div>
  );
}

export function ParcelDetails({
  parcel: p,
  onRefresh,
  refreshing,
}: {
  parcel: Json<ParcelView>;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const bathText =
    p.baths === null && p.halfBaths === null ? null : `${p.baths ?? 0} full${p.halfBaths ? `, ${p.halfBaths} half` : ""}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold">Public record: {p.situsAddress ?? "no street address on record"}</h4>
          <p className="text-xs text-zinc-500">PIN {p.pin}</p>
        </div>
        <button className="btn px-2 py-1 text-xs" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h5 className="mb-1 text-sm font-semibold">Overview</h5>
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
          <h5 className="mb-1 text-sm font-semibold">Ownership &amp; financial</h5>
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
    </div>
  );
}
