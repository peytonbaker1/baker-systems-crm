// Activities: the activity log on each contact. Every query filters on userId.
import { and, desc, eq } from "drizzle-orm";
import { activities, type Activity } from "@/drizzle/schema";
import type { ActivityInput } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";
import { contactsService } from "./contacts.service";

const db = () => NeonDatabaseProvider.getInstance().db;

// The API sends dates as text; the database wants Date objects.
function toRow(input: ActivityInput) {
  const { occurredAt, ...rest } = input;
  return occurredAt ? { ...rest, occurredAt: new Date(occurredAt) } : rest;
}

export const activitiesService = {
  /** A contact's log, newest first. Null if the contact isn't this user's. */
  async listForContact(userId: string, contactId: string): Promise<Activity[] | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    return db()
      .select()
      .from(activities)
      .where(and(eq(activities.contactId, contactId), eq(activities.userId, userId)))
      .orderBy(desc(activities.occurredAt));
  },

  /** Add an entry to a contact's log. Null if the contact isn't this user's. */
  async create(userId: string, contactId: string, input: ActivityInput): Promise<Activity | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const [row] = await db()
      .insert(activities)
      .values({ ...toRow(input), userId, contactId })
      .returning();
    return row;
  },

  async update(userId: string, id: string, input: Partial<ActivityInput>): Promise<Activity | null> {
    if (Object.keys(input).length === 0) {
      const [row] = await db().select().from(activities).where(and(eq(activities.id, id), eq(activities.userId, userId)));
      return row ?? null;
    }
    const [row] = await db()
      .update(activities)
      .set(toRow(input))
      .where(and(eq(activities.id, id), eq(activities.userId, userId)))
      .returning();
    return row ?? null;
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(activities)
      .where(and(eq(activities.id, id), eq(activities.userId, userId)))
      .returning({ id: activities.id });
    return deleted.length > 0;
  },
};
