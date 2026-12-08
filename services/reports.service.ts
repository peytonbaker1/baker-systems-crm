// Research reports: research.html files from the AEO engine, attached to a contact.
// Every query filters on userId.
import { and, desc, eq } from "drizzle-orm";
import { researchReports } from "@/drizzle/schema";
import type { ReportInput } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";
import { contactsService } from "./contacts.service";

const db = () => NeonDatabaseProvider.getInstance().db;

// Lists never include the (large) HTML itself, just the details.
const summaryColumns = {
  id: researchReports.id,
  contactId: researchReports.contactId,
  title: researchReports.title,
  runDate: researchReports.runDate,
  createdAt: researchReports.createdAt,
};
export type ReportSummary = { id: string; contactId: string; title: string; runDate: string; createdAt: Date };

export const reportsService = {
  /** A contact's reports, latest run first. Null if the contact isn't this user's. */
  async listForContact(userId: string, contactId: string): Promise<ReportSummary[] | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    return db()
      .select(summaryColumns)
      .from(researchReports)
      .where(and(eq(researchReports.contactId, contactId), eq(researchReports.userId, userId)))
      .orderBy(desc(researchReports.runDate), desc(researchReports.createdAt));
  },

  async create(userId: string, contactId: string, input: ReportInput): Promise<ReportSummary | null> {
    if (!(await contactsService.get(userId, contactId))) return null;
    const [row] = await db()
      .insert(researchReports)
      .values({ ...input, userId, contactId })
      .returning(summaryColumns);
    return row;
  },

  /** Details for the viewer page (no HTML). */
  async getSummary(userId: string, id: string): Promise<ReportSummary | null> {
    const [row] = await db()
      .select(summaryColumns)
      .from(researchReports)
      .where(and(eq(researchReports.id, id), eq(researchReports.userId, userId)));
    return row ?? null;
  },

  /** The report's full HTML, or null if not found / not this user's. */
  async getHtml(userId: string, id: string): Promise<string | null> {
    const [row] = await db()
      .select({ html: researchReports.html })
      .from(researchReports)
      .where(and(eq(researchReports.id, id), eq(researchReports.userId, userId)));
    return row?.html ?? null;
  },

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(researchReports)
      .where(and(eq(researchReports.id, id), eq(researchReports.userId, userId)))
      .returning({ id: researchReports.id });
    return deleted.length > 0;
  },
};
