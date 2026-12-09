// Registry: trigger type (as saved in a rule) -> the code that handles it.
// Adding a trigger = one new file + one line here.
import type { TriggerHandler } from "../types";
import { daysAfterCreated } from "./days-after-created";

export const triggers: Record<string, TriggerHandler> = {
  days_after_created: daysAfterCreated,
};
