// The workflow runner. For one user:
//   for each enabled rule
//     for each contact that matches the rule's filter, is due, and hasn't had this rule fire yet:
//       claim a run row -> do the action -> record the result -> add an activity to the contact
// Nothing here knows about specific trigger/action types; those live in triggers/ and actions/.
import type { Contact, WorkflowFilter } from "@/drizzle/schema";
import { activitiesService } from "@/services/activities.service";
import { contactsService } from "@/services/contacts.service";
import { workflowsService } from "@/services/workflows.service";
import { actions } from "./actions";
import { triggers } from "./triggers";

export type RunSummary = { rulesChecked: number; fired: number; errors: number };

function matchesFilter(contact: Contact, filter: WorkflowFilter): boolean {
  if (filter.kind && contact.kind !== filter.kind) return false;
  return true;
}

export async function runWorkflows(userId: string): Promise<RunSummary> {
  const now = new Date();
  const rules = await workflowsService.listEnabledRules(userId);
  const contacts = await contactsService.listAll(userId);
  const summary: RunSummary = { rulesChecked: rules.length, fired: 0, errors: 0 };

  for (const rule of rules) {
    const trigger = triggers[rule.trigger.type];
    const action = actions[rule.action.type];

    // A broken rule is logged as an error run, never a crash.
    const problem = !trigger
      ? `Unknown trigger type "${rule.trigger.type}".`
      : !action
        ? `Unknown action type "${rule.action.type}".`
        : (trigger.validate(rule.trigger) ?? action.validate(rule.action));
    if (problem) {
      await workflowsService.logRuleError(userId, rule.id, problem);
      summary.errors++;
      continue;
    }

    const alreadyFired = await workflowsService.firedContactIds(rule.id);

    for (const contact of contacts) {
      if (alreadyFired.has(contact.id)) continue;
      if (!matchesFilter(contact, rule.filter)) continue;
      if (!trigger.isDue(contact, rule.trigger, now)) continue;

      const runId = await workflowsService.claimRun(userId, rule.id, contact.id);
      if (!runId) continue; // fired already (e.g. a second click at the same moment)

      try {
        const outcome = await action.run({ userId, contact, action: rule.action, now });
        await workflowsService.finishRun(runId, "ok", outcome.result);
        await activitiesService.create(userId, contact.id, {
          type: "other",
          body: `Workflow "${rule.name}": ${outcome.summary}`,
          source: "workflow",
          meta: { ruleId: rule.id, runId, ...outcome.result },
        });
        summary.fired++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await workflowsService.finishRun(runId, "error", { error: message });
        summary.errors++;
      }
    }
  }

  return summary;
}
