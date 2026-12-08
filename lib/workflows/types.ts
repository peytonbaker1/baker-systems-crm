// The shapes every trigger and action handler follows.
// To add a new kind: write one file in triggers/ or actions/ and add one line to its index.ts.
import type { Contact, WorkflowAction, WorkflowTrigger } from "@/drizzle/schema";

export type TriggerHandler = {
  /** Check the rule's trigger settings. Return a plain-language problem, or null if fine. */
  validate(trigger: WorkflowTrigger): string | null;
  /** Is this contact due for the rule right now? */
  isDue(contact: Contact, trigger: WorkflowTrigger, now: Date): boolean;
};

export type ActionOutcome = {
  summary: string; // one line for the contact's activity log, e.g. 'Created task "Check in with John"'
  result: Record<string, unknown>; // saved on the run row, e.g. { taskId }
};

export type ActionHandler = {
  validate(action: WorkflowAction): string | null;
  run(input: { userId: string; contact: Contact; action: WorkflowAction; now: Date }): Promise<ActionOutcome>;
};
