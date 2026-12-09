"use client";
// Look up an address in public records and confirm the right parcel.
// Used by "+ Add address" (where "Save anyway" without a parcel is allowed)
// and by "Find parcel" on a property that has none yet. Saves nothing itself.
import { useState } from "react";
import { api } from "@/lib/client-api";
import type { ParcelRecord } from "@/lib/property/types";
import type { LookupResult } from "@/services/parcel-records.service";

/** What the user chose: the typed address, plus the confirmed parcel or null for "no parcel". */
export type ParcelChoice = { address: string; parcel: { source: string; pin: string } | null; match: ParcelRecord | null };

export function ParcelPicker({
  contactId,
  initialAddress,
  allowNoParcel,
  onChoose,
}: {
  contactId: string;
  initialAddress: string;
  allowNoParcel: boolean;
  onChoose: (choice: ParcelChoice) => void;
}) {
  const [address, setAddress] = useState(initialAddress);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookUp(event: React.FormEvent) {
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

  const noParcel = () => onChoose({ address: address.trim(), parcel: null, match: null });

  return (
    <div className="space-y-3">
      <form onSubmit={lookUp} className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="parcel-address">Address</label>
        <input
          id="parcel-address"
          className="input min-w-0 flex-1"
          placeholder="e.g. 206 S Main St"
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            setResult(null);
          }}
          required
        />
        <button className="btn btn-primary" disabled={busy}>{busy ? "Looking up…" : "Look up"}</button>
      </form>

      {error && <p className="error-text">{error}</p>}
      {result?.warning && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{result.warning}</p>}

      {result && result.candidates.length === 0 && (
        <div className="space-y-2 rounded-md bg-zinc-50 px-3 py-2 text-sm">
          <p className="font-medium">No parcel found.</p>
          <p className="text-zinc-600">{result.coverageNote}</p>
          {allowNoParcel && <button className="btn" onClick={noParcel}>Save anyway</button>}
        </div>
      )}

      {result && result.candidates.length > 0 && (
        <>
          <p className="text-sm">
            {result.candidates.length === 1 ? "Is this the right parcel?" : "Which parcel is it?"}
          </p>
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
                    {c.sqft !== null && ` · ${c.sqft.toLocaleString()} sq ft`}
                  </p>
                </div>
                <button
                  className="btn px-3 py-1"
                  onClick={() => onChoose({ address: address.trim(), parcel: { source: result.source, pin: c.parcelId }, match: c })}
                >
                  This one
                </button>
              </li>
            ))}
          </ul>
          {result.candidates.length >= 10 && <p className="muted">Showing the first 10. Add the house number to narrow it down.</p>}
          {allowNoParcel && (
            <button className="text-sm text-blue-700 underline" onClick={noParcel}>None of these: save without a parcel</button>
          )}
        </>
      )}
    </div>
  );
}
