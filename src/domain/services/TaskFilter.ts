// MODEL LAYER – search and filters (Flutter: task_filter.dart). All criteria must match together;
// an empty criterion matches every task. Applied in the client to the loaded tasks.
import type { Priority } from "../models/Enums";
import type { Task } from "../models/Task";

export interface TaskFilters {
  /** trimmed, case-insensitive, found in title or description */
  search: string;
  /** a member id in the task's assignees ("My tasks" = the signed-in user's id); "" = anyone */
  assigneeId: string;
  projectId: string;
  typeId: string;
  /** the task's priority is in it; empty = any */
  priorities: Priority[];
}

export const EMPTY_FILTERS: TaskFilters = {
  search: "",
  assigneeId: "",
  projectId: "",
  typeId: "",
  priorities: [],
};

export function hasActiveFilters(f: TaskFilters): boolean {
  return (
    f.search.trim() !== "" ||
    f.assigneeId !== "" ||
    f.projectId !== "" ||
    f.typeId !== "" ||
    f.priorities.length > 0
  );
}

export function matchesFilters(task: Task, f: TaskFilters): boolean {
  const needle = f.search.trim().toLowerCase();
  if (
    needle &&
    !task.title.toLowerCase().includes(needle) &&
    !task.description.toLowerCase().includes(needle)
  ) {
    return false;
  }
  if (f.assigneeId && !task.assigneeIds.includes(f.assigneeId)) return false;
  if (f.projectId && task.projectId !== f.projectId) return false;
  if (f.typeId && task.typeId !== f.typeId) return false;
  return f.priorities.length === 0 || f.priorities.includes(task.priority);
}

export function filterScheduled<T extends { task: Task }>(items: readonly T[], f: TaskFilters): T[] {
  return items.filter((i) => matchesFilters(i.task, f));
}
