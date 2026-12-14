// MODEL LAYER – the shared TaskFlow data model (tables of the public schema).
// Dates are "YYYY-MM-DD" local calendar days, times "HH:mm", timestamps ISO 8601.
import type { Priority, RecurrenceFrequency, UserRole } from "./Enums";

/** A row of `tasks` with its assignees. A task's days live in task_occurrences. */
export interface Task {
  id: string;
  taskNumber: number;
  title: string;
  description: string;
  priority: Priority;
  estimatedMinutes: number;
  typeId: string | null;
  projectId: string | null;
  /** null = one-time task */
  recurrence: RecurrenceFrequency | null;
  /** one-time: the original day; recurring: the first day */
  startDate: string;
  /** optional time of day for calendar views, "HH:mm" */
  startTime: string | null;
  createdBy: string;
  createdAt: string;
  escalatedOn: string | null;
  escalatedFromDate: string | null;
  escalatedFromPriority: Priority | null;
  assigneeIds: string[];
}

/** One scheduled day of a task with its own status. */
export interface TaskOccurrence {
  taskId: string;
  date: string;
  statusId: string;
}

/** A task paired with its occurrence on one day (stored, or a computed recurring day). */
export interface ScheduledTask {
  task: Task;
  occurrence: TaskOccurrence;
}

/** A Kanban column. */
export interface TaskStatus {
  id: string;
  name: string;
  sortOrder: number;
  isDone: boolean;
  isDefault: boolean;
}

export interface TaskType {
  id: string;
  name: string;
  colorHex: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  isArchived: boolean;
  createdAt: string;
}

export interface Member {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  createdAt: string;
}

export interface Comment {
  id: string;
  taskId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

/** The parameters of the create_task database function. */
export interface NewTaskInput {
  title: string;
  description: string;
  priority: Priority;
  estimatedMinutes: number;
  typeId: string | null;
  projectId: string | null;
  recurrence: RecurrenceFrequency | null;
  startDate: string;
  startTime: string | null;
  assigneeIds: string[];
}

/** The only task columns a client may change after creation. */
export type TaskEdit = Partial<
  Pick<Task, "title" | "description" | "priority" | "estimatedMinutes" | "typeId" | "projectId">
>;

export interface ProjectInput {
  name: string;
  description: string;
  color: string;
}

export interface TaskTypeInput {
  name: string;
  colorHex: string;
}
