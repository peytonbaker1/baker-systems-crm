// Parcel records: the cache of PUBLIC parcel data, one row per (source, pin),
// shared by every property that points at that parcel.
//
// No user_id on purpose: this is public-record data, not anyone's private data.
// Users only ever reach it through one of their OWN properties, and
// properties.service.ts checks that ownership before calling anything here.
import { and, eq } from "drizzle-orm";
import { parcelRecords, type ParcelRow } from "@/drizzle/schema";
import { DEFAULT_PROVIDER_ID, getProvider } from "@/lib/property/providers";
import { PropertyError, type ParcelRecord, type PropertyProvider } from "@/lib/property/types";
import { NeonDatabaseProvider } from "@/providers/neon";

const db = () => NeonDatabaseProvider.getInstance().db;

/** What a lookup returns: matches to confirm. Nothing is saved. */
export type LookupResult = {
  source: string;
  sourceName: string;
  coverageNote: string;
  warning: string | null; // e.g. "This source doesn't cover Simpsonville..."
  candidates: ParcelRecord[];
};

/** A cached parcel plus the source's display name, for "Source: ..." on screen. */
export type ParcelView = ParcelRow & { sourceName: string };

function providerOrError(id: string): PropertyProvider {
  const provider = getProvider(id);
  if (!provider) throw new PropertyError(`Unknown property source "${id}".`, 400);
  return provider;
}

export function toParcelView(row: ParcelRow): ParcelView {
  return { ...row, sourceName: getProvider(row.source)?.sourceName ?? row.source };
}

export const parcelRecordsService = {
  /** Search the public source by address. Saves nothing. */
  async lookup(address: string, sourceId = DEFAULT_PROVIDER_ID): Promise<LookupResult> {
    const provider = providerOrError(sourceId);
    const candidates = await provider.search(address);
    return {
      source: provider.id,
      sourceName: provider.sourceName,
      coverageNote: provider.coverageNote,
      warning: provider.warningFor(address),
      candidates,
    };
  },

  /**
   * Fetch one parcel fresh from the source and save it in the cache (insert or update).
   * Used when a property is linked to a parcel, and by Refresh.
   */
  async fetchAndCache(sourceId: string, pin: string): Promise<ParcelView> {
    const provider = providerOrError(sourceId);
    const record = await provider.getByParcelId(pin);
    if (!record) throw new PropertyError("The source doesn't have that parcel (anymore). It may have been split or renumbered.", 404);

    const { parcelId, ...fields } = record;
    const values = { ...fields, fetchedAt: new Date() };
    const [row] = await db()
      .insert(parcelRecords)
      .values({ ...values, source: provider.id, pin: parcelId })
      .onConflictDoUpdate({ target: [parcelRecords.source, parcelRecords.pin], set: values })
      .returning();
    return toParcelView(row);
  },

  async get(sourceId: string, pin: string): Promise<ParcelView | null> {
    const [row] = await db()
      .select()
      .from(parcelRecords)
      .where(and(eq(parcelRecords.source, sourceId), eq(parcelRecords.pin, pin)));
    return row ? toParcelView(row) : null;
  },
};
