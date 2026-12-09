// Trigger "days_after_created": the contact is due once it's at least N days old.
// Settings: { "type": "days_after_created", "days": 30 }   (days: 0 = right away)
import type { TriggerHandler } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;
// The database and app server clocks can differ slightly. Without this slack, a
// contact created a moment ago could look like it was created "in the future"
// and a days: 0 rule would skip it.
const CLOCK_SLACK_MS = 60 * 1000;

export const daysAfterCreated: TriggerHandler = {
  validate(trigger) {
    const days = trigger.days;
    if (typeof days !== "number" || !Number.isInteger(days) || days < 0) {
      return "days_after_created needs \"days\": a whole number, 0 or more.";
    }
    return null;
  },

  isDue(contact, trigger, now) {
    const days = trigger.days as number;
    return contact.createdAt.getTime() + days * DAY_MS <= now.getTime() + CLOCK_SLACK_MS;
  },
};
