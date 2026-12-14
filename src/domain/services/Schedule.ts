// MODEL LAYER – which task appears on which day. Identical rules in all TaskFlow clients
// (Flutter: recurs_on.dart, schedule_day.dart, schedule_range.dart, schedule_backlog.dart).
import { priorityRank, STATUS_TODO } from "../models/Enums";
import type { ScheduledTask, Task, TaskOccurrence } from "../models/Task";
import { addDays, dayOfMonth, weekday } from "./DateUtils";

/**
 * Whether the recurring `task` repeats on `date`. Always false for one-time tasks and for days
 * before the start date. Monthly tasks skip months without the start date's day (31st → no April).
 */
export function recursOn(task: Pick<Task, "recurrence" | "startDate">, date: string): boolean {
  if (task.recurrence === null || date < task.startDate) return false;
  switch (task.recurrence) {
    case "daily":
      return true;
    case "weekly":
      return weekday(date) === weekday(task.startDate);
    case "monthly":
      return dayOfMonth(date) === dayOfMonth(task.startDate);
  }
}

/** Highest priority first, then title A–Z (by UTF-16 code unit, like Dart's compareTo). */
export function compareByPriorityThenTitle(a: ScheduledTask, b: ScheduledTask): number {
  const byPriority = priorityRank(b.task.priority) - priorityRank(a.task.priority);
  if (byPriority !== 0) return byPriority;
  return compareText(a.task.title, b.task.title);
}

export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A recurring task's day nobody has touched yet: status to-do, never written to the database. */
function unstartedDay(task: Task, date: string): ScheduledTask {
  return { task, occurrence: { taskId: task.id, date, statusId: STATUS_TODO } };
}

/** The tasks scheduled on `date`: stored occurrences, then untouched recurring days. */
export function scheduleDay(date: string, tasks: Iterable<Task>, occurrences: Iterable<TaskOccurrence>): ScheduledTask[] {
  const byId = new Map<string, Task>();
  for (const t of tasks) byId.set(t.id, t);

  const scheduled: ScheduledTask[] = [];
  for (const occurrence of occurrences) {
    if (occurrence.date !== date) continue;
    const task = byId.get(occurrence.taskId);
    if (!task) continue;
    byId.delete(occurrence.taskId);
    scheduled.push({ task, occurrence });
  }
  for (const task of byId.values()) {
    if (recursOn(task, date)) scheduled.push(unstartedDay(task, date));
  }
  return scheduled.sort(compareByPriorityThenTitle);
}

/** The tasks scheduled on each day from `first` to `last` inclusive, day by day. */
export function scheduleRange(
  first: string,
  last: string,
  tasks: Iterable<Task>,
  occurrences: Iterable<TaskOccurrence>,
): ScheduledTask[] {
  const taskList = [...tasks];
  const occurrenceList = [...occurrences];
  const out: ScheduledTask[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) {
    out.push(...scheduleDay(day, taskList, occurrenceList));
  }
  return out;
}

/** Every day from `first` to `last` inclusive. */
export function daysBetween(first: string, last: string): string[] {
  const days: string[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

/** How far ahead to look for a recurring task's next day. */
const MAX_DAYS_AHEAD = 366;

/**
 * Every task once, for the backlog: a one-time task with its stored occurrence, a recurring task
 * with its next day on or after `today` in the status stored for that day, or to-do.
 */
export function scheduleBacklog(
  tasks: Iterable<Task>,
  occurrences: Iterable<TaskOccurrence>,
  today: string,
): ScheduledTask[] {
  const byTask = new Map<string, TaskOccurrence[]>();
  for (const o of occurrences) {
    const list = byTask.get(o.taskId);
    if (list) list.push(o);
    else byTask.set(o.taskId, [o]);
  }

  const out: ScheduledTask[] = [];
  for (const task of tasks) {
    const stored = byTask.get(task.id) ?? [];
    const occurrence = task.recurrence ? nextRecurringDay(task, stored, today) : latest(stored);
    if (occurrence) out.push({ task, occurrence });
  }
  return out;
}

function latest(stored: TaskOccurrence[]): TaskOccurrence | null {
  let result: TaskOccurrence | null = null;
  for (const o of stored) if (!result || o.date > result.date) result = o;
  return result;
}

function nextRecurringDay(task: Task, stored: TaskOccurrence[], today: string): TaskOccurrence | null {
  for (let offset = 0; offset < MAX_DAYS_AHEAD; offset++) {
    const day = addDays(today, offset);
    if (!recursOn(task, day)) continue;
    return stored.find((o) => o.date === day) ?? { taskId: task.id, date: day, statusId: STATUS_TODO };
  }
  return null;
}

export interface BacklogSections {
  /** One-time tasks not finished: earliest day first, then priority, then title. */
  scheduled: ScheduledTask[];
  /** Recurring tasks: priority first, then title. */
  recurring: ScheduledTask[];
  /** One-time tasks in a finished status: latest day first. */
  completed: ScheduledTask[];
}

export function backlogSections(backlog: ScheduledTask[], doneStatusIds: ReadonlySet<string>): BacklogSections {
  const scheduled: ScheduledTask[] = [];
  const recurring: ScheduledTask[] = [];
  const completed: ScheduledTask[] = [];
  for (const item of backlog) {
    if (item.task.recurrence) recurring.push(item);
    else if (doneStatusIds.has(item.occurrence.statusId)) completed.push(item);
    else scheduled.push(item);
  }
  const byDate = (a: ScheduledTask, b: ScheduledTask) => compareText(a.occurrence.date, b.occurrence.date);
  scheduled.sort((a, b) => byDate(a, b) || compareByPriorityThenTitle(a, b));
  recurring.sort(compareByPriorityThenTitle);
  completed.sort((a, b) => byDate(b, a) || compareByPriorityThenTitle(a, b));
  return { scheduled, recurring, completed };
}
