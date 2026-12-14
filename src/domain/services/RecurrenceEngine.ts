// MODEL LAYER – RecurrenceEngine: decide în ce zile apare un task recurent
import { RecurrenceFrequency } from "../models/Enums";
import type { Task } from "../models/Task";
import { diffDays } from "./DateUtils";

export function occursOn(task: Task, day: string): boolean {
  const diff = diffDays(day, task.scheduledDate);
  if (!task.recurrence) return diff === 0;
  if (diff < 0) return false;
  switch (task.recurrence) {
    case RecurrenceFrequency.DAILY:
      return true;
    case RecurrenceFrequency.WEEKLY:
      return diff % 7 === 0;
    default:
      return diff === 0;
  }
}

export interface CalendarEntry {
  task: Task;
  /** true = apariție generată pentru un task recurent (nu se mută cu drag & drop) */
  virtual: boolean;
}

export function entriesForDay(tasks: Task[], day: string): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (const task of tasks) {
    if (task.scheduledDate === day) entries.push({ task, virtual: false });
    else if (task.recurrence && occursOn(task, day)) entries.push({ task, virtual: true });
  }
  return entries;
}
