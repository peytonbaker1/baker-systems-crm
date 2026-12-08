// Tasks: the to-do board that workflows (and Peyton) write to. Every query filters on userId.
import { and, asc, eq, sql } from "drizzle-orm";
import { contacts, tasks, type Task, type TaskStatus } from "@/drizzle/schema";
import type { TaskInput, TaskUpdate } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";
import { contactsService } from "./contacts.service";

const db = () => NeonDatabaseProvider.getInstance().db;

// A task plus the name of the contact it's about (if any), for showing in lists.
export type TaskWithContact = Task & { contactName: string | null };

function toRow(input: TaskUpdate) {
  const { dueAt, ...rest } = input;
  if (dueAt === undefined) return rest;
  return { ...rest, dueAt: dueAt === null ? null : new Date(dueAt) };
}

// Linking a task to a contact? The contact must be this user's.
async function contactIsMine(userId: string, contactId: string | null | undefined) {
  if (!contactId) return true;
  return (await contactsService.get(userId, contactId)) !== null;
}

export const tasksService = {
  /** Tasks, soonest due first (no due date last). Filter by status and/or contact. */
  async list(userId: string, options: { status?: TaskStatus; contactId?: string } = {}): Promise<TaskWithContact[]> {
    const conditions = [eq(tasks.userId, userId)];
    if (options.status) conditions.push(eq(tasks.status, options.status));
    if (options.contactId) conditions.push(eq(tasks.contactId, options.contactId));
    const rows = await db()
      .select({ task: tasks, contactName: contacts.name })
      .from(tasks)
      .leftJoin(contacts, eq(contacts.id, tasks.contactId))
      .where(and(...conditions))
      .orderBy(sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt));
    return rows.map((row) => ({ ...row.task, contactName: row.contactName }));
  },

  /** Null if the task links to a contact that isn't this user's. */
  async create(userId: string, input: TaskInput): Promise<Task | null> {
    if (!(await contactIsMine(userId, input.contactId))) return null;
    const [row] = await db()
      .insert(tasks)
      .values({ ...toRow(input), title: input.title, userId })
      .returning();
    return row;
  },

  async update(userId: string, id: string, input: TaskUpdate): Promise<Task | null> {
    if (!(await contactIsMine(userId, input.contactId))) return null;
    if (Object.keys(input).length === 0) {
      const [row] = await db().select().from(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
      return row ?? null;
    }
    const [row] = await db()
      .update(tasks)
      .set(toRow(input))
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row ?? null;
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });
    return deleted.length > 0;
  },
};
