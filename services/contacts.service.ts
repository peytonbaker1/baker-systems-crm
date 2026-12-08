// Contacts: every query for the contacts table lives here.
// Every function takes userId and filters on it, so one user can never
// read, change or delete another user's contacts. "Not yours" and "doesn't
// exist" look the same to the caller: null (or false), which routes turn into 404.
import { and, asc, eq, ilike, or } from "drizzle-orm";
import { contacts, type Contact } from "@/drizzle/schema";
import type { ContactInput, ContactUpdate } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";

const db = () => NeonDatabaseProvider.getInstance().db;

export const contactsService = {
  /** All of the user's contacts, A to Z. Optional search across name, company, email and phone. */
  async list(userId: string, search?: string): Promise<Contact[]> {
    const mine = eq(contacts.userId, userId);
    const term = search?.trim();
    const where = term
      ? and(
          mine,
          or(
            ilike(contacts.name, `%${term}%`),
            ilike(contacts.companyName, `%${term}%`),
            ilike(contacts.email, `%${term}%`),
            ilike(contacts.phone, `%${term}%`),
          ),
        )
      : mine;
    return db().select().from(contacts).where(where).orderBy(asc(contacts.name));
  },

  /** One contact, or null if it doesn't exist or isn't this user's. */
  async get(userId: string, id: string): Promise<Contact | null> {
    const [row] = await db()
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)));
    return row ?? null;
  },

  async create(userId: string, input: ContactInput): Promise<Contact> {
    const [row] = await db()
      .insert(contacts)
      .values({ ...input, userId })
      .returning();
    return row;
  },

  /** Update only the fields given. Null if not found / not this user's. */
  async update(userId: string, id: string, input: ContactUpdate): Promise<Contact | null> {
    if (Object.keys(input).length === 0) return this.get(userId, id);
    const [row] = await db()
      .update(contacts)
      .set(input)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning();
    return row ?? null;
  },

  /** Delete (its activities and reports go with it). False if not found / not this user's. */
  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning({ id: contacts.id });
    return deleted.length > 0;
  },

  /** Every contact of this user, for the workflow runner and capture matching. */
  async listAll(userId: string): Promise<Contact[]> {
    return db().select().from(contacts).where(eq(contacts.userId, userId));
  },
};
