// Properties: the addresses that matter for a contact (their home, places they're
// interested in, listings, sold), each optionally linked to a public parcel record.
// Every query filters on userId, and every method first checks the contact or
// property belongs to this user.
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  parcelRecords,
  properties,
  propertyNotes,
  type Property,
  type PropertyNote,
} from "@/drizzle/schema";
import { PropertyError } from "@/lib/property/types";
import type { PropertyCreate, PropertyUpdate } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";
import { contactsService } from "./contacts.service";
import { parcelRecordsService, toParcelView, type LookupResult, type ParcelView } from "./parcel-records.service";

const db = () => NeonDatabaseProvider.getInstance().db;

/** Everything one tab shows: the property, its public parcel (if linked) and your notes. */
export type PropertyView = Property & { parcel: ParcelView | null; notes: PropertyNote[] };

async function ownProperty(userId: string, id: string): Promise<Property | null> {
  const [row] = await db()
    .select()
    .from(properties)
    .where(and(eq(properties.id, id), eq(properties.userId, userId)));
  return row ?? null;
}

/** Load properties with their parcel and notes, current home first, then in the order added. */
async function loadViews(userId: string, where: ReturnType<typeof and>): Promise<PropertyView[]> {
  const rows = await db()
    .select({ property: properties, parcel: parcelRecords })
    .from(properties)
    .leftJoin(
      parcelRecords,
      and(eq(parcelRecords.source, properties.parcelSource), eq(parcelRecords.pin, properties.parcelPin)),
    )
    .where(where)
    .orderBy(
      desc(sql`${properties.type} = 'current_home'`),
      asc(properties.sortOrder),
      asc(properties.createdAt),
    );
  if (rows.length === 0) return [];

  const notes = await db()
    .select()
    .from(propertyNotes)
    .where(and(eq(propertyNotes.userId, userId), inArray(propertyNotes.propertyId, rows.map((r) => r.property.id))))
    .orderBy(desc(propertyNotes.createdAt));

  return rows.map(({ property, parcel }) => ({
    ...property,
    parcel: parcel ? toParcelView(parcel) : null,
    notes: notes.filter((n) => n.propertyId === property.id),
  }));
}

async function loadView(userId: string, id: string): Promise<PropertyView | null> {
  const [view] = await loadViews(userId, and(eq(properties.id, id), eq(properties.userId, userId)));
  return view ?? null;
}

/** Link to a parcel: fetch it fresh from the source (never trust the browser's copy) and cache it. */
async function linkColumns(parcel: { source: string; pin: string } | null | undefined) {
  if (parcel === undefined) return {};
  if (parcel === null) return { parcelSource: null, parcelPin: null };
  const cached = await parcelRecordsService.fetchAndCache(parcel.source, parcel.pin);
  return { parcelSource: cached.source, parcelPin: cached.pin };
}

export const propertiesService = {
  /** A contact's properties (tabs). Null if the contact isn't this user's. */
  async listForContact(userId: string, contactId: string): Promise<PropertyView[] | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    return loadViews(userId, and(eq(properties.contactId, contactId), eq(properties.userId, userId)));
  },

  /** Search public records for an address. Saves nothing. Null if the contact isn't this user's. */
  async lookup(userId: string, contactId: string, address: string, source?: string): Promise<LookupResult | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    return parcelRecordsService.lookup(address, source);
  },

  async create(userId: string, contactId: string, input: PropertyCreate): Promise<PropertyView | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const link = await linkColumns(input.parcel ?? null);
    // New tabs go after the existing ones.
    const [{ next }] = await db()
      .select({ next: sql<number>`coalesce(max(${properties.sortOrder}), -1) + 1` })
      .from(properties)
      .where(and(eq(properties.contactId, contactId), eq(properties.userId, userId)));
    const [row] = await db()
      .insert(properties)
      .values({
        userId,
        contactId,
        address: input.address,
        label: input.label ?? null,
        type: input.type ?? "interested",
        sortOrder: Number(next),
        ...link,
      })
      .returning({ id: properties.id });
    return loadView(userId, row.id);
  },

  /** "Use as current home": a current_home property from the contact's own address. */
  async createCurrentHome(userId: string, contactId: string): Promise<PropertyView | null> {
    const contact = await contactsService.get(userId, contactId);
    if (!contact) return null;
    const cityLine = [contact.city, [contact.state, contact.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const address = [contact.addressLine, cityLine].filter(Boolean).join(", ");
    if (!contact.addressLine) throw new PropertyError("This contact has no street address yet. Add one first.", 400);

    const [existing] = await db()
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.contactId, contactId), eq(properties.userId, userId), eq(properties.type, "current_home")));
    if (existing) throw new PropertyError("This contact already has a current home.", 409);

    // Saved without a parcel; the tab offers "Find parcel" so the match gets confirmed.
    return this.create(userId, contactId, { address, type: "current_home", label: null, parcel: null });
  },

  /** Edit address/label/type, or link/unlink a parcel. Null if not this user's. */
  async update(userId: string, id: string, input: PropertyUpdate): Promise<PropertyView | null> {
    if (!(await ownProperty(userId, id))) return null;
    const { parcel, ...fields } = input;
    const link = await linkColumns(parcel);
    await db()
      .update(properties)
      .set({ ...fields, ...link })
      .where(and(eq(properties.id, id), eq(properties.userId, userId)));
    return loadView(userId, id);
  },

  /** Fetch the linked parcel fresh from its source. Null if not this user's. */
  async refresh(userId: string, id: string): Promise<PropertyView | null> {
    const property = await ownProperty(userId, id);
    if (!property) return null;
    if (!property.parcelSource || !property.parcelPin) {
      throw new PropertyError("This property isn't linked to a parcel yet. Use Find parcel first.", 400);
    }
    await parcelRecordsService.fetchAndCache(property.parcelSource, property.parcelPin);
    return loadView(userId, id);
  },

  /** Remove a property and its notes. The shared public parcel record stays cached. */
  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(properties)
      .where(and(eq(properties.id, id), eq(properties.userId, userId)))
      .returning({ id: properties.id });
    return deleted.length > 0;
  },

  /** True if the property exists and is this user's (used by the notes service). */
  async isOwn(userId: string, id: string): Promise<boolean> {
    return (await ownProperty(userId, id)) !== null;
  },
};
