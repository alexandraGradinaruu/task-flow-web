// INFRASTRUCTURE – data access contract for the shared TaskFlow database.
// The ViewModels depend only on this interface; SupabaseTaskRepository is the real implementation.
import type { UserRole } from "../../domain/models/Enums";
import type {
  Comment,
  Member,
  NewTaskInput,
  Project,
  ProjectInput,
  Subtask,
  Task,
  TaskEdit,
  TaskOccurrence,
  TaskStatus,
  TaskType,
  TaskTypeInput,
} from "../../domain/models/Task";

export class RepositoryError extends Error {}

/** Tasks plus the stored occurrences needed to schedule them. */
export interface TasksWithOccurrences {
  tasks: Task[];
  occurrences: TaskOccurrence[];
}

/** Tables of the public schema that push changes through Supabase Realtime. */
export type RealtimeTable =
  | "tasks"
  | "task_assignees"
  | "task_occurrences"
  | "task_statuses"
  | "task_types"
  | "projects"
  | "profiles"
  | "subtasks"
  | "comments";

export interface TaskRepository {
  // ---- reference data ----
  loadStatuses(): Promise<TaskStatus[]>;
  loadTypes(): Promise<TaskType[]>;
  loadProjects(): Promise<Project[]>;
  loadMembers(): Promise<Member[]>;

  // ---- tasks and their days ----
  /** "Range load": stored occurrences in first..last, plus their tasks and every recurring task started by `last`. */
  loadRange(first: string, last: string): Promise<TasksWithOccurrences>;
  /** Every task with all its stored occurrences (backlog). */
  loadAll(): Promise<TasksWithOccurrences>;
  /** One task with all its stored occurrences, or null if it doesn't exist (any more). */
  loadTask(id: string): Promise<TasksWithOccurrences>;

  /** The end-of-day rule. `today` is the device's local date. Returns how many tasks moved. */
  processOverdueTasks(today: string): Promise<number>;

  createTask(input: NewTaskInput): Promise<Task>;
  updateTask(id: string, edit: TaskEdit): Promise<void>;
  deleteTask(id: string): Promise<void>;
  setTaskAssignees(taskId: string, userIds: string[]): Promise<void>;
  /** Upserts the status of one day of a task. */
  setOccurrenceStatus(taskId: string, date: string, statusId: string): Promise<void>;
  /** Moves a one-time task's single occurrence from one day to another. */
  moveOccurrence(taskId: string, from: string, to: string): Promise<void>;

  // ---- subtasks and comments ----
  listSubtasks(taskId: string): Promise<Subtask[]>;
  addSubtask(taskId: string, title: string): Promise<Subtask>;
  setSubtaskDone(id: string, isDone: boolean): Promise<void>;
  deleteSubtask(id: string): Promise<void>;

  listComments(taskId: string): Promise<Comment[]>;
  addComment(taskId: string, text: string): Promise<Comment>;
  deleteComment(id: string): Promise<void>;

  // ---- statuses ----
  addStatus(name: string, sortOrder: number): Promise<void>;
  renameStatus(id: string, name: string): Promise<void>;
  deleteStatus(id: string): Promise<void>;

  // ---- administration ----
  createProject(input: ProjectInput): Promise<void>;
  updateProject(id: string, patch: Partial<ProjectInput> & { isArchived?: boolean }): Promise<void>;
  createTaskType(input: TaskTypeInput): Promise<void>;
  updateTaskType(id: string, patch: Partial<TaskTypeInput>): Promise<void>;
  setMemberRole(userId: string, role: UserRole): Promise<void>;
  setMemberActive(userId: string, isActive: boolean): Promise<void>;

  // ---- realtime ----
  /** Calls `onChange` for any insert/update/delete on `tables`. Returns an unsubscribe function. */
  subscribe(tables: readonly RealtimeTable[], onChange: () => void): () => void;
}
