// MODEL LAYER – filtrare pură (aceeași pentru Board, Backlog și Calendar)
import type { PriorityLevel } from "../models/Enums";
import type { Task, TaskType } from "../models/Task";

export interface TaskFilters {
  scope: "all" | "mine";
  assigneeId: string; // "" = oricine
  projectId: string;
  priority: "" | PriorityLevel;
  type: "" | TaskType;
  search: string;
}

export const EMPTY_FILTERS: TaskFilters = {
  scope: "all",
  assigneeId: "",
  projectId: "",
  priority: "",
  type: "",
  search: "",
};

export function hasActiveFilters(f: TaskFilters): boolean {
  return (
    f.scope !== "all" ||
    f.assigneeId !== "" ||
    f.projectId !== "" ||
    f.priority !== "" ||
    f.type !== "" ||
    f.search.trim() !== ""
  );
}

export function filterTasks(tasks: Task[], f: TaskFilters, currentUserId: string): Task[] {
  const q = f.search.trim().toLowerCase();
  return tasks.filter(
    (t) =>
      (f.scope === "all" || t.assigneeIds.includes(currentUserId)) &&
      (!f.assigneeId || t.assigneeIds.includes(f.assigneeId)) &&
      (!f.projectId || t.projectId === f.projectId) &&
      (!f.priority || t.priority === f.priority) &&
      (!f.type || t.type === f.type) &&
      (!q || t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)),
  );
}
