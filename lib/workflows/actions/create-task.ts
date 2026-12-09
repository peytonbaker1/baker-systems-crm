// Action "create_task": adds a task for the contact.
// Settings: { "type": "create_task", "title": "Check in with {{contact.name}}", "due_in_days": 0 }
import { tasksService } from "@/services/tasks.service";
import { fillTemplate } from "../template";
import type { ActionHandler } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;

export const createTask: ActionHandler = {
  validate(action) {
    if (typeof action.title !== "string" || action.title.trim() === "") {
      return "create_task needs a \"title\".";
    }
    const due = action.due_in_days;
    if (due !== undefined && (typeof due !== "number" || !Number.isInteger(due) || due < 0)) {
      return "create_task \"due_in_days\" must be a whole number, 0 or more.";
    }
    return null;
  },

  async run({ userId, contact, action, now }) {
    const title = fillTemplate(action.title as string, contact);
    const dueInDays = (action.due_in_days as number | undefined) ?? 0;
    const task = await tasksService.create(userId, {
      title,
      dueAt: new Date(now.getTime() + dueInDays * DAY_MS).toISOString(),
      contactId: contact.id,
      source: "workflow",
    });
    if (!task) throw new Error("Could not create the task.");
    return { summary: `Created task "${title}"`, result: { taskId: task.id, title } };
  },
};
