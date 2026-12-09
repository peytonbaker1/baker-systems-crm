// Property notes: what YOU write about a property. Kept in their own table so
// they're never mixed up with public parcel data. Every query filters on userId.
import { and, eq } from "drizzle-orm";
import { propertyNotes, type PropertyNote } from "@/drizzle/schema";
import { NeonDatabaseProvider } from "@/providers/neon";
import { propertiesService } from "./properties.service";

const db = () => NeonDatabaseProvider.getInstance().db;

export const propertyNotesService = {
  /** Add a note. Null if the property isn't this user's. */
  async create(userId: string, propertyId: string, body: string): Promise<PropertyNote | null> {
    if (!(await propertiesService.isOwn(userId, propertyId))) return null;
    const [row] = await db().insert(propertyNotes).values({ userId, propertyId, body }).returning();
    return row;
  },

  async update(userId: string, id: string, body: string): Promise<PropertyNote | null> {
    const [row] = await db()
      .update(propertyNotes)
      .set({ body })
      .where(and(eq(propertyNotes.id, id), eq(propertyNotes.userId, userId)))
      .returning();
    return row ?? null;
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(propertyNotes)
      .where(and(eq(propertyNotes.id, id), eq(propertyNotes.userId, userId)))
      .returning({ id: propertyNotes.id });
    return deleted.length > 0;
  },
};
