// Properties: public parcel records attached to a contact.
// Looks parcels up through a provider (lib/property/providers/) and saves them.
// Every query filters on userId; every method first checks the contact is this user's.
import { and, desc, eq } from "drizzle-orm";
import { properties, type Property } from "@/drizzle/schema";
import { DEFAULT_PROVIDER_ID, getProvider } from "@/lib/property/providers";
import { PropertyLookupError, type ParcelRecord, type PropertyProvider } from "@/lib/property/types";
import type { PropertyAdd } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";
import { contactsService } from "./contacts.service";

const db = () => NeonDatabaseProvider.getInstance().db;

/** A property plus where it came from, for display ("Source: ..."). */
export type PropertyWithSource = Property & { sourceName: string };

/** What the lookup returns: candidates to choose from. Nothing is saved yet. */
export type LookupResult = {
  provider: string;
  sourceName: string;
  coverageNote: string;
  warning: string | null; // e.g. "This source doesn't cover Simpsonville..."
  candidates: ParcelRecord[];
};

function providerOrError(id: string): PropertyProvider {
  const provider = getProvider(id);
  if (!provider) throw new PropertyLookupError(`Unknown property source "${id}".`, 400);
  return provider;
}

function withSource(row: Property): PropertyWithSource {
  return { ...row, sourceName: getProvider(row.provider)?.sourceName ?? row.provider };
}

/** The standard columns from a provider's record (everything except ids and timestamps). */
function columnsFrom(record: ParcelRecord) {
  return { ...record, fetchedAt: new Date() };
}

export const propertiesService = {
  /** A contact's saved properties, newest first. Null if the contact isn't this user's. */
  async listForContact(userId: string, contactId: string): Promise<PropertyWithSource[] | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const rows = await db()
      .select()
      .from(properties)
      .where(and(eq(properties.contactId, contactId), eq(properties.userId, userId)))
      .orderBy(desc(properties.createdAt));
    return rows.map(withSource);
  },

  /** Search the public source for an address. Saves nothing. Null if the contact isn't this user's. */
  async lookup(userId: string, contactId: string, address: string, providerId = DEFAULT_PROVIDER_ID): Promise<LookupResult | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const provider = providerOrError(providerId);
    const candidates = await provider.search(address);
    return {
      provider: provider.id,
      sourceName: provider.sourceName,
      coverageNote: provider.coverageNote,
      warning: provider.warningFor(address),
      candidates,
    };
  },

  /**
   * Save the parcel the user picked. We fetch it again from the source by its id
   * instead of trusting values sent from the browser. Saving the same parcel twice
   * on one contact just updates it.
   */
  async add(userId: string, contactId: string, input: PropertyAdd): Promise<PropertyWithSource | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const provider = providerOrError(input.provider);
    const record = await provider.getByParcelId(input.parcelId);
    if (!record) throw new PropertyLookupError("That parcel wasn't found at the source anymore.", 404);

    const values = { ...columnsFrom(record), userId, contactId, provider: provider.id, addressQuery: input.addressQuery ?? null };
    const [row] = await db()
      .insert(properties)
      .values(values)
      .onConflictDoUpdate({
        target: [properties.contactId, properties.provider, properties.parcelId],
        set: { ...columnsFrom(record), addressQuery: values.addressQuery },
      })
      .returning();
    return withSource(row);
  },

  /** Fetch fresh data from the source and overwrite the saved values. Null if not this user's. */
  async refresh(userId: string, id: string): Promise<PropertyWithSource | null> {
    const [existing] = await db()
      .select()
      .from(properties)
      .where(and(eq(properties.id, id), eq(properties.userId, userId)));
    if (!existing) return null;

    const record = await providerOrError(existing.provider).getByParcelId(existing.parcelId);
    if (!record) throw new PropertyLookupError("The source no longer has this parcel. It may have been split or renumbered.", 404);

    const [row] = await db()
      .update(properties)
      .set(columnsFrom(record))
      .where(and(eq(properties.id, id), eq(properties.userId, userId)))
      .returning();
    return withSource(row);
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(properties)
      .where(and(eq(properties.id, id), eq(properties.userId, userId)))
      .returning({ id: properties.id });
    return deleted.length > 0;
  },
};
