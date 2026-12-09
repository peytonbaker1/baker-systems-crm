// Property provider: City of Greenville, SC public GIS, layer "Parcels with Ownership".
// Free, no API key. Checked live on Dec 9, 2026.
//
// THINGS TO KNOW ABOUT THIS SOURCE (all verified):
// - Coverage: the City of Greenville plus a ring around it (Mauldin and Berea are
//   in; Simpsonville, Greer, Travelers Rest, Taylors and Five Forks are NOT).
// - STREET/CITY/STATE/ZIP5 are the OWNER'S MAILING ADDRESS, not the property.
//   The property's own address is STRNUM (number) + LOCATE (street name only,
//   e.g. "MAIN" for "S Main St", no direction or suffix). We search on those.
// - Numbers use 0 for "unknown" (an office has 0 bedrooms). We turn 0 into null.
// - No year built, and no SC "assessed value" (only taxable and fair market value).
// - Errors come back as HTTP 200 with an `error` object in the body.
import { PropertyLookupError, type ParcelRecord, type PropertyProvider } from "../types";

const config = {
  id: "greenville_city",
  sourceName: "City of Greenville GIS (Parcels with Ownership)",
  coverageNote:
    "This source covers the City of Greenville and nearby areas (including Mauldin and Berea), " +
    "but not Simpsonville, Greer, Travelers Rest, Taylors or Five Forks.",
  layerUrl: "https://citygis.greenvillesc.gov/arcgis/rest/services/AddressSearch/Property/MapServer/3/query",
  // Towns with no parcels in this layer (checked by map area). If one is typed, the
  // matches are a same-numbered street somewhere else, so we warn instead of guessing.
  notCovered: ["SIMPSONVILLE", "GREER", "TRAVELERS REST", "TAYLORS", "FIVE FORKS", "FOUNTAIN INN"],
  maxResults: 10,
  timeoutMs: 8000,
};

// Words people type that LOCATE leaves out: directions at the start, street types at the end.
const DIRECTIONS = new Set(["N", "S", "E", "W", "NE", "NW", "SE", "SW", "NORTH", "SOUTH", "EAST", "WEST"]);
const STREET_TYPES = new Set([
  "ST", "STREET", "RD", "ROAD", "AVE", "AV", "AVENUE", "DR", "DRIVE", "LN", "LANE", "CT", "COURT",
  "WAY", "BLVD", "BOULEVARD", "CIR", "CIRCLE", "PKWY", "PARKWAY", "HWY", "HIGHWAY", "PL", "PLACE",
  "TRL", "TRAIL", "TER", "TERRACE", "LOOP", "RUN", "XING", "CROSSING", "EXT", "PIKE", "SQ", "ALY",
]);

/**
 * Keep only characters that can appear in an address, then double any ' (the SQL
 * way to escape a quote). We build the service's `where` text from user input, so
 * this is what stops "injection": nothing typed can end our quoted text early.
 */
function sqlSafe(text: string): string {
  return text.replace(/[^A-Za-z0-9 .'&-]/g, " ").replace(/--/g, " ").replace(/'/g, "''").trim();
}

/**
 * "206 S Main St, Greenville SC 29601" -> { number: "206", street: "MAIN" }
 * Drops everything after the first comma (city/state/zip), a leading direction
 * and a trailing street type, since LOCATE stores only the bare street name.
 */
export function parseAddress(input: string): { number: string | null; street: string } {
  const firstPart = input.split(",")[0].toUpperCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
  const words = firstPart.split(" ").filter(Boolean);
  let number: string | null = null;
  if (words.length > 1 && /^\d+[A-Z]?$/.test(words[0])) number = words.shift()!;
  if (words.length > 1 && DIRECTIONS.has(words[0])) words.shift();
  if (words.length > 1 && STREET_TYPES.has(words[words.length - 1])) words.pop();
  return { number, street: words.join(" ") };
}

// ---- Turning the source's fields into our standard ones ----

type Attributes = Record<string, unknown>;

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
/** 0 means "unknown" in this layer, so only positive numbers count. */
function positive(value: unknown): number | null {
  return typeof value === "number" && value > 0 ? value : null;
}
/** DEEDTE is a number like 20231204 -> "2023-12-04". */
function yyyymmdd(value: unknown): string | null {
  const s = String(value ?? "");
  return /^\d{8}$/.test(s) && s !== "00000000" ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : null;
}

function toRecord(feature: { properties?: Attributes; geometry?: unknown }): ParcelRecord {
  const p = feature.properties ?? {};
  const situs = [text(p.STRNUM), text(p.LOCATE)].filter(Boolean).join(" ");
  const cityLine = [text(p.CITY), [text(p.STATE), text(p.ZIP5)].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const mailing = [text(p.STREET), cityLine].filter(Boolean).join(", ");
  const owner = [text(p.OWNAM1), text(p.OWNAM2)].filter(Boolean).join(", ");
  return {
    parcelId: String(p.PIN ?? "").trim(),
    situsAddress: situs || null,
    subdivision: text(p.SUBDIV),
    landUse: text(p.LANDUSE),
    // TACRES is the tax record's acreage; when it's blank, use the size measured from the map.
    acres: positive(p.TACRES) ?? positive(p.GIS_ACRES),
    sqft: positive(p.SQFEET),
    beds: positive(p.BEDROOMS),
    baths: positive(p.BATHRMS),
    halfBaths: positive(p.HALFBATH),
    yearBuilt: null, // not in this layer
    ownerName: owner || null,
    ownerMailing: mailing || null,
    lastSalePrice: positive(p.SLPRICE), // 0 = no recorded price (e.g. a gift or quitclaim deed)
    lastSaleDate: yyyymmdd(p.DEEDTE), // the latest deed's date
    taxableMarketValue: positive(p.TAXMKTVAL),
    fairMarketValue: positive(p.FAIRMKTVAL),
    totalTax: positive(p.TOTTAX),
    geometry: (feature.geometry as ParcelRecord["geometry"]) ?? null,
    raw: p,
  };
}

/** Ask the service. Throws PropertyLookupError with a plain message if it fails. */
async function query(where: string, maxResults: number): Promise<ParcelRecord[]> {
  const params = new URLSearchParams({
    where,
    outFields: "*",
    returnGeometry: "true",
    outSR: "4326", // longitude/latitude, what Leaflet uses
    resultRecordCount: String(maxResults),
    f: "geojson",
  });

  let response: Response;
  try {
    response = await fetch(`${config.layerUrl}?${params}`, { signal: AbortSignal.timeout(config.timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new PropertyLookupError(
      timedOut ? "The Greenville property service didn't answer in time. Try again." : "Couldn't reach the Greenville property service.",
      timedOut ? 504 : 502,
    );
  }
  if (!response.ok) throw new PropertyLookupError("The Greenville property service returned an error.", 502);

  const body = await response.json().catch(() => null);
  // This service reports errors as HTTP 200 + { error: {...} }, so check the body too.
  if (!body || body.error || !Array.isArray(body.features)) {
    console.error("Greenville GIS error:", JSON.stringify(body?.error ?? "no features in response"));
    throw new PropertyLookupError("The Greenville property service couldn't run that search.", 502);
  }
  return body.features.map(toRecord).filter((r: ParcelRecord) => r.parcelId !== "");
}

export const greenvilleCity: PropertyProvider = {
  id: config.id,
  sourceName: config.sourceName,
  coverageNote: config.coverageNote,

  warningFor(address) {
    const typed = address.toUpperCase();
    const town = config.notCovered.find((name) => typed.includes(name));
    if (!town) return null;
    const pretty = town.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    return `This source doesn't cover ${pretty}. Any matches below are probably a street with the same name somewhere else.`;
  },

  async search(address) {
    const { number, street } = parseAddress(address);
    const safeStreet = sqlSafe(street);
    if (safeStreet.length < 2) throw new PropertyLookupError("Type a street address, e.g. 206 S Main St.", 400);
    const streetMatch = `UPPER(LOCATE) LIKE '%${safeStreet}%'`;
    const where = number ? `STRNUM = '${sqlSafe(number)}' AND ${streetMatch}` : streetMatch;
    return query(where, config.maxResults);
  },

  async getByParcelId(parcelId) {
    const [record] = await query(`PIN = '${sqlSafe(parcelId)}'`, 1);
    return record ?? null;
  },
};
