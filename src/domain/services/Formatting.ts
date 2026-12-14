// MODEL LAYER – labels and formats shared by the views (same wording as the other clients).
import type { Priority, RecurrenceFrequency, UserRole } from "../models/Enums";
import type { Task } from "../models/Task";
import type { Progress, Workload } from "./TeamStats";
import { addDays, fromISO } from "./DateUtils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Elena Konstantinou" -> "Elena K." */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "User";
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.`;
}

/** "TF-104" */
export function taskCode(task: Pick<Task, "taskNumber">): string {
  return `TF-${task.taskNumber}`;
}

export function priorityLabel(p: Priority): string {
  return p === "low" ? "Low" : p === "medium" ? "Medium" : "High";
}

export function roleLabel(r: UserRole): string {
  return r === "admin" ? "Admin" : "Member";
}

export function recurrenceLabel(r: RecurrenceFrequency | null): string {
  switch (r) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
    default:
      return "One-time";
  }
}

/** 45 -> "45m", 120 -> "2h", 90 -> "1h 30m" */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "9 Mar" */
export function shortDate(iso: string): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Whether the end-of-day rule moved `task` to `date` (shown on that day's card). */
export function wasMovedTo(task: Task, date: string): boolean {
  return task.escalatedOn !== null && task.escalatedOn === date;
}

/** "Moved from yesterday · was Medium" or "Moved from 9 Mar · was Low"; null when not moved to `date`. */
export function escalationNote(task: Task, date: string): string | null {
  if (!wasMovedTo(task, date) || !task.escalatedFromDate || !task.escalatedFromPriority) return null;
  const from = task.escalatedFromDate === addDays(date, -1) ? "yesterday" : shortDate(task.escalatedFromDate);
  return `Moved from ${from} · was ${priorityLabel(task.escalatedFromPriority)}`;
}

export function escalationBanner(count: number): string {
  return count === 1
    ? "1 unfinished task was moved here and raised one priority level."
    : `${count} unfinished tasks were moved here and raised one priority level.`;
}

/** "3 open tasks · 4h 30m this week" or "No open tasks this week" */
export function formatWorkload(w: Workload | undefined): string {
  if (!w || w.taskCount === 0) return "No open tasks this week";
  const tasks = w.taskCount === 1 ? "1 open task" : `${w.taskCount} open tasks`;
  return `${tasks} · ${formatMinutes(w.minutes)} this week`;
}

/** "14 of 18 tasks done this week" or "No tasks this week" */
export function formatProgress(p: Progress): string {
  if (p.total === 0) return "No tasks this week";
  return `${p.done} of ${p.total} tasks done this week`;
}
