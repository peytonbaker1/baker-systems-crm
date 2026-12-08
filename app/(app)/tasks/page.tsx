"use client";
// /tasks: every task across all contacts. Open ones by default.
import { useState } from "react";
import { TaskList } from "@/components/task-list";

export default function TasksPage() {
  const [showDone, setShowDone] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Tasks</h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
          Show done
        </label>
      </div>
      <TaskList showDone={showDone} />
    </div>
  );
}
