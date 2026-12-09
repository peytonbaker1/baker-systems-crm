// The shape every property provider (a public GIS source) must fill in.
// Adding a new source (e.g. Greenville COUNTY) = one new file in providers/
// that returns ParcelRecords, plus one line in providers/index.ts.
import type { ParcelGeometry } from "@/drizzle/schema";

/** One parcel in standard form. null = the source doesn't have that value. */
export type ParcelRecord = {
  parcelId: string;
  situsAddress: string | null; // where the property is
  subdivision: string | null;
  landUse: string | null;
  acres: number | null;
  sqft: number | null;
  beds: number | null;
  baths: number | null;
  halfBaths: number | null;
  yearBuilt: number | null;
  ownerName: string | null;
  ownerMailing: string | null; // where the tax bill goes, NOT the property
  lastSalePrice: number | null;
  lastSaleDate: string | null; // "YYYY-MM-DD"
  taxableMarketValue: number | null;
  fairMarketValue: number | null;
  totalTax: number | null;
  geometry: ParcelGeometry | null; // GeoJSON in longitude/latitude, ready for Leaflet
  raw: Record<string, unknown>; // the source's full record, untouched
};

export type PropertyProvider = {
  id: string; // stored in properties.provider
  sourceName: string; // shown under each property: "Source: ..."
  coverageNote: string; // shown when a search finds nothing
  /** A warning about the typed address (e.g. a town the source doesn't cover), or null. */
  warningFor(address: string): string | null;
  /** Up to a handful of parcels matching a typed address. */
  search(address: string): Promise<ParcelRecord[]>;
  /** One parcel by its id (used to save and refresh), or null if it's gone. */
  getByParcelId(parcelId: string): Promise<ParcelRecord | null>;
};

/**
 * A property request that can't be done, with a plain message and the HTTP status
 * our API should answer with (e.g. 404 parcel gone, 409 already has a current home,
 * 502 the GIS service failed).
 */
export class PropertyError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "PropertyError";
  }
}

/** For API routes: turn a PropertyError into a response; anything else is a real bug, so rethrow. */
export function propertyErrorResponse(error: unknown): Response {
  if (error instanceof PropertyError) return Response.json({ error: error.message }, { status: error.status });
  throw error;
}
