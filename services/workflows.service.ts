// Workflow rules and the run log. Every query filters on userId.
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { contacts, workflowRules, workflowRuns, type RunStatus, type WorkflowRule } from "@/drizzle/schema";
import type { WorkflowRuleInput, WorkflowRuleUpdate } from "@/lib/validation";
import { NeonDatabaseProvider } from "@/providers/neon";

const db = () => NeonDatabaseProvider.getInstance().db;

export type RunWithNames = {
  id: string;
  firedAt: Date;
  status: RunStatus;
  result: Record<string, unknown>;
  ruleName: string;
  contactId: string | null;
  contactName: string | null;
};

export const workflowsService = {
  // ---- Rules ----
  async listRules(userId: string): Promise<WorkflowRule[]> {
    return db().select().from(workflowRules).where(eq(workflowRules.userId, userId)).orderBy(asc(workflowRules.createdAt));
  },

  async listEnabledRules(userId: string): Promise<WorkflowRule[]> {
    return db()
      .select()
      .from(workflowRules)
      .where(and(eq(workflowRules.userId, userId), eq(workflowRules.enabled, true)))
      .orderBy(asc(workflowRules.createdAt));
  },

  async createRule(userId: string, input: WorkflowRuleInput): Promise<WorkflowRule> {
    const [row] = await db()
      .insert(workflowRules)
      .values({ ...input, userId })
      .returning();
    return row;
  },

  async updateRule(userId: string, id: string, input: WorkflowRuleUpdate): Promise<WorkflowRule | null> {
    if (Object.keys(input).length === 0) {
      const [row] = await db().select().from(workflowRules).where(and(eq(workflowRules.id, id), eq(workflowRules.userId, userId)));
      return row ?? null;
    }
    const [row] = await db()
      .update(workflowRules)
      .set(input)
      .where(and(eq(workflowRules.id, id), eq(workflowRules.userId, userId)))
      .returning();
    return row ?? null;
  },

  async removeRule(userId: string, id: string): Promise<boolean> {
    const deleted = await db()
      .delete(workflowRules)
      .where(and(eq(workflowRules.id, id), eq(workflowRules.userId, userId)))
      .returning({ id: workflowRules.id });
    return deleted.length > 0;
  },

  // ---- Run log ----

  /** Contacts this rule has already fired for successfully (so they're skipped). */
  async firedContactIds(ruleId: string): Promise<Set<string>> {
    const rows = await db()
      .select({ contactId: workflowRuns.contactId })
      .from(workflowRuns)
      .where(and(eq(workflowRuns.ruleId, ruleId), eq(workflowRuns.status, "ok")));
    return new Set(rows.map((row) => row.contactId).filter((id): id is string => id !== null));
  },

  /**
   * Claim the right to fire a rule for a contact, BEFORE doing the action.
   * Inserts the run row; the unique (rule_id, contact_id) constraint means only
   * one claim can ever succeed, even if "Run now" is clicked twice at once.
   * A previous ERROR run may be retried (its row is taken over).
   * Returns the run id, or null if the rule already fired for this contact.
   */
  async claimRun(userId: string, ruleId: string, contactId: string): Promise<string | null> {
    const rows = await db()
      .insert(workflowRuns)
      .values({ userId, ruleId, contactId, status: "ok", result: {} })
      .onConflictDoUpdate({
        target: [workflowRuns.ruleId, workflowRuns.contactId],
        set: { status: "ok", result: {}, firedAt: sql`now()` },
        setWhere: eq(workflowRuns.status, "error"),
      })
      .returning({ id: workflowRuns.id });
    return rows[0]?.id ?? null;
  },

  /** Record how a claimed run went. */
  async finishRun(runId: string, status: RunStatus, result: Record<string, unknown>): Promise<void> {
    await db().update(workflowRuns).set({ status, result }).where(eq(workflowRuns.id, runId));
  },

  /** A problem with the rule itself (e.g. unknown trigger type), not with one contact. */
  async logRuleError(userId: string, ruleId: string, message: string): Promise<void> {
    await db().insert(workflowRuns).values({ userId, ruleId, contactId: null, status: "error", result: { error: message } });
  },

  /** Most recent runs, with rule and contact names, for the admin page. */
  async listRecentRuns(userId: string, limit = 25): Promise<RunWithNames[]> {
    return db()
      .select({
        id: workflowRuns.id,
        firedAt: workflowRuns.firedAt,
        status: workflowRuns.status,
        result: workflowRuns.result,
        ruleName: workflowRules.name,
        contactId: workflowRuns.contactId,
        contactName: contacts.name,
      })
      .from(workflowRuns)
      .innerJoin(workflowRules, eq(workflowRules.id, workflowRuns.ruleId))
      .leftJoin(contacts, eq(contacts.id, workflowRuns.contactId))
      .where(eq(workflowRuns.userId, userId))
      .orderBy(desc(workflowRuns.firedAt))
      .limit(limit);
  },
};
