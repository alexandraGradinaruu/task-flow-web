// MODEL LAYER – domain enums. The values are exactly the Postgres enum values of the
// shared TaskFlow database (see the "TaskFlow shared backend guide"), so they are sent as is.

export type UserRole = "member" | "admin";
export const USER_ROLES: readonly UserRole[] = ["member", "admin"];

/** In order, lowest first (the order of the Postgres enum task_priority). */
export type Priority = "low" | "medium" | "high";
export const PRIORITIES: readonly Priority[] = ["low", "medium", "high"];

export type RecurrenceFrequency = "daily" | "weekly" | "monthly";
export const RECURRENCES: readonly RecurrenceFrequency[] = ["daily", "weekly", "monthly"];

/** The only fixed status ids; every other status is read from task_statuses. */
export const STATUS_TODO = "to-do";
export const STATUS_IN_PROGRESS = "in-progress";
export const STATUS_COMPLETED = "completed";

export function priorityRank(p: Priority): number {
  return PRIORITIES.indexOf(p);
}
