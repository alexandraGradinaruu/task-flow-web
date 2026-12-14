// MODEL LAYER – workflow position of a new custom status (Flutter: order_for_new_status.dart).
import type { TaskStatus } from "../models/Task";

/** Sorts statuses in workflow order. */
export function sortStatuses(statuses: readonly TaskStatus[]): TaskStatus[] {
  return [...statuses].sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Puts a new status just before the first finished status, so "In Review" lands between
 * "In Progress" and "Completed". `statuses` must be in workflow order.
 */
export function orderForNewStatus(statuses: readonly TaskStatus[]): number {
  if (statuses.length === 0) return 10;
  const doneIndex = statuses.findIndex((s) => s.isDone);
  const lastOrder = statuses[statuses.length - 1]!.sortOrder;
  if (doneIndex <= 0) return lastOrder + 10;
  const before = statuses[doneIndex - 1]!.sortOrder;
  const after = statuses[doneIndex]!.sortOrder;
  const middle = Math.floor((before + after) / 2);
  return middle === before ? lastOrder + 10 : middle;
}

/** Refuses a name another status already has, ignoring case. */
export function isStatusNameTaken(statuses: readonly TaskStatus[], name: string, exceptId?: string): boolean {
  const n = name.trim().toLowerCase();
  return statuses.some((s) => s.id !== exceptId && s.name.trim().toLowerCase() === n);
}

export function doneStatusIds(statuses: readonly TaskStatus[]): Set<string> {
  return new Set(statuses.filter((s) => s.isDone).map((s) => s.id));
}
