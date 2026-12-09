// Registry: action type (as saved in a rule) -> the code that handles it.
// Adding an action = one new file + one line here.
import type { ActionHandler } from "../types";
import { createTask } from "./create-task";

export const actions: Record<string, ActionHandler> = {
  create_task: createTask,
};
