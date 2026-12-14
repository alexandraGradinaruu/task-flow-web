// INFRASTRUCTURE – Supabase implementation of TaskRepository for the shared TaskFlow database.
// Table, column and function names are exactly those of the shared schema (Gonres/TaskFlow,
// supabase/migrations). Permissions are enforced by row-level security; here we only map rows.
import type { Priority, RecurrenceFrequency, UserRole } from "../../domain/models/Enums";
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
import { supabase } from "./supabaseClient";
import { RepositoryError, type RealtimeTable, type TaskRepository, type TasksWithOccurrences } from "./TaskRepository";

// ---- row types --------------------------------------------------------------------------------
interface TaskRow {
  id: string;
  task_number: number;
  title: string;
  description: string;
  priority: Priority;
  estimated_minutes: number;
  type_id: string | null;
  project_id: string | null;
  recurrence: RecurrenceFrequency | null;
  start_date: string;
  start_time: string | null;
  created_by: string;
  created_at: string;
  escalated_on: string | null;
  escalated_from_date: string | null;
  escalated_from_priority: Priority | null;
  task_assignees?: { user_id: string }[];
  task_occurrences?: OccurrenceRow[];
}
interface OccurrenceRow {
  task_id: string;
  date: string;
  status_id: string;
}
interface StatusRow {
  id: string;
  name: string;
  sort_order: number;
  is_done: boolean;
  is_default: boolean;
}
interface TypeRow {
  id: string;
  name: string;
  color_hex: string;
}
interface ProjectRow {
  id: string;
  name: string;
  description: string;
  color: string;
  is_archived: boolean;
  created_at: string;
}
interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}
interface SubtaskRow {
  id: string;
  task_id: string;
  title: string;
  is_done: boolean;
  created_at: string;
}
interface CommentRow {
  id: string;
  task_id: string;
  author_id: string;
  text: string;
  created_at: string;
}

// ---- helpers ----------------------------------------------------------------------------------
type DbError = { message: string } | null;

/** Errors from database functions come back as the Postgres message; it is shown as is. */
function unwrap<T>(res: { data: unknown; error: DbError }): T {
  if (res.error) throw new RepositoryError(res.error.message);
  return res.data as T;
}

function check(res: { error: DbError }): void {
  if (res.error) throw new RepositoryError(res.error.message);
}

/** An update/delete refused by RLS changes zero rows instead of failing: turn it into an error. */
function expectAffected(res: { data: unknown[] | null; error: DbError }): void {
  if (res.error) throw new RepositoryError(res.error.message);
  if (!res.data || res.data.length === 0) {
    throw new RepositoryError("You don't have permission to change this.");
  }
}

const TASK_SELECT = "*, task_assignees(user_id)";
const OCCURRENCE_SELECT = "task_id, date, status_id";

const toOccurrence = (r: OccurrenceRow): TaskOccurrence => ({ taskId: r.task_id, date: r.date, statusId: r.status_id });

function toTask(r: TaskRow): Task {
  return {
    id: r.id,
    taskNumber: r.task_number,
    title: r.title,
    description: r.description ?? "",
    priority: r.priority,
    estimatedMinutes: r.estimated_minutes,
    typeId: r.type_id,
    projectId: r.project_id,
    recurrence: r.recurrence,
    startDate: r.start_date,
    startTime: r.start_time ? r.start_time.slice(0, 5) : null, // "09:00:00" -> "09:00"
    createdBy: r.created_by,
    createdAt: r.created_at,
    escalatedOn: r.escalated_on,
    escalatedFromDate: r.escalated_from_date,
    escalatedFromPriority: r.escalated_from_priority,
    assigneeIds: (r.task_assignees ?? []).map((a) => a.user_id),
  };
}

const toStatus = (r: StatusRow): TaskStatus => ({
  id: r.id,
  name: r.name,
  sortOrder: r.sort_order,
  isDone: r.is_done,
  isDefault: r.is_default,
});
const toType = (r: TypeRow): TaskType => ({ id: r.id, name: r.name, colorHex: r.color_hex });
const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  name: r.name,
  description: r.description ?? "",
  color: r.color,
  isArchived: r.is_archived,
  createdAt: r.created_at,
});
const toMember = (r: ProfileRow): Member => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  role: r.role,
  isActive: r.is_active,
  createdAt: r.created_at,
});
const toSubtask = (r: SubtaskRow): Subtask => ({
  id: r.id,
  taskId: r.task_id,
  title: r.title,
  isDone: r.is_done,
  createdAt: r.created_at,
});
const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  taskId: r.task_id,
  authorId: r.author_id,
  text: r.text,
  createdAt: r.created_at,
});

let channelCounter = 0;

// ---- implementation ---------------------------------------------------------------------------
export class SupabaseTaskRepository implements TaskRepository {
  async loadStatuses(): Promise<TaskStatus[]> {
    const res = await supabase.from("task_statuses").select("*").order("sort_order");
    return unwrap<StatusRow[]>(res).map(toStatus);
  }

  async loadTypes(): Promise<TaskType[]> {
    const res = await supabase.from("task_types").select("*").order("name");
    return unwrap<TypeRow[]>(res).map(toType);
  }

  async loadProjects(): Promise<Project[]> {
    const res = await supabase.from("projects").select("*").order("name");
    return unwrap<ProjectRow[]>(res).map(toProject);
  }

  async loadMembers(): Promise<Member[]> {
    const res = await supabase.from("profiles").select("*").order("full_name");
    return unwrap<ProfileRow[]>(res).map(toMember);
  }

  async loadRange(first: string, last: string): Promise<TasksWithOccurrences> {
    // 1. stored occurrences in the range
    const occRes = await supabase
      .from("task_occurrences")
      .select(OCCURRENCE_SELECT)
      .gte("date", first)
      .lte("date", last);
    const occurrences = unwrap<OccurrenceRow[]>(occRes).map(toOccurrence);

    // 2. their tasks, plus every recurring task that started by `last`
    const ids = [...new Set(occurrences.map((o) => o.taskId))];
    const recurring = `and(recurrence.not.is.null,start_date.lte.${last})`;
    const filter = ids.length > 0 ? `id.in.(${ids.join(",")}),${recurring}` : recurring;
    const taskRes = await supabase.from("tasks").select(TASK_SELECT).or(filter);
    const tasks = unwrap<TaskRow[]>(taskRes).map(toTask);
    return { tasks, occurrences };
  }

  async loadAll(): Promise<TasksWithOccurrences> {
    const res = await supabase
      .from("tasks")
      .select(`${TASK_SELECT}, task_occurrences(${OCCURRENCE_SELECT})`);
    return this.splitOccurrences(unwrap<TaskRow[]>(res));
  }

  async loadTask(id: string): Promise<TasksWithOccurrences> {
    const res = await supabase
      .from("tasks")
      .select(`${TASK_SELECT}, task_occurrences(${OCCURRENCE_SELECT})`)
      .eq("id", id);
    return this.splitOccurrences(unwrap<TaskRow[]>(res));
  }

  private splitOccurrences(rows: TaskRow[]): TasksWithOccurrences {
    return {
      tasks: rows.map(toTask),
      occurrences: rows.flatMap((r) => (r.task_occurrences ?? []).map(toOccurrence)),
    };
  }

  async processOverdueTasks(today: string): Promise<number> {
    const res = await supabase.rpc("process_overdue_tasks", { p_today: today });
    return unwrap<number>(res) ?? 0;
  }

  async createTask(input: NewTaskInput): Promise<Task> {
    const res = await supabase
      .rpc("create_task", {
        p_title: input.title,
        p_description: input.description,
        p_priority: input.priority,
        p_estimated_minutes: input.estimatedMinutes,
        p_type_id: input.typeId,
        p_project_id: input.projectId,
        p_recurrence: input.recurrence,
        p_start_date: input.startDate,
        p_assignee_ids: input.assigneeIds,
        p_start_time: input.startTime,
      })
      .single();
    const row = unwrap<TaskRow>(res);
    return toTask({ ...row, task_assignees: input.assigneeIds.map((user_id) => ({ user_id })) });
  }

  async updateTask(id: string, edit: TaskEdit): Promise<void> {
    // Only these columns: recurrence and start_date never change after creation.
    const columns: Record<string, unknown> = {};
    if (edit.title !== undefined) columns.title = edit.title;
    if (edit.description !== undefined) columns.description = edit.description;
    if (edit.priority !== undefined) columns.priority = edit.priority;
    if (edit.estimatedMinutes !== undefined) columns.estimated_minutes = edit.estimatedMinutes;
    if (edit.typeId !== undefined) columns.type_id = edit.typeId;
    if (edit.projectId !== undefined) columns.project_id = edit.projectId;
    if (Object.keys(columns).length === 0) return;
    expectAffected(await supabase.from("tasks").update(columns).eq("id", id).select("id"));
  }

  async deleteTask(id: string): Promise<void> {
    // days, assignees, subtasks and comments are deleted with the task (on delete cascade)
    expectAffected(await supabase.from("tasks").delete().eq("id", id).select("id"));
  }

  async setTaskAssignees(taskId: string, userIds: string[]): Promise<void> {
    check(await supabase.rpc("set_task_assignees", { p_task_id: taskId, p_user_ids: userIds }));
  }

  async setOccurrenceStatus(taskId: string, date: string, statusId: string): Promise<void> {
    expectAffected(
      await supabase
        .from("task_occurrences")
        .upsert({ task_id: taskId, date, status_id: statusId }, { onConflict: "task_id,date" })
        .select("id"),
    );
  }

  async moveOccurrence(taskId: string, from: string, to: string): Promise<void> {
    expectAffected(
      await supabase
        .from("task_occurrences")
        .update({ date: to })
        .eq("task_id", taskId)
        .eq("date", from)
        .select("id"),
    );
  }

  async listSubtasks(taskId: string): Promise<Subtask[]> {
    const res = await supabase.from("subtasks").select("*").eq("task_id", taskId).order("created_at");
    return unwrap<SubtaskRow[]>(res).map(toSubtask);
  }

  async addSubtask(taskId: string, title: string): Promise<Subtask> {
    const res = await supabase.from("subtasks").insert({ task_id: taskId, title }).select("*").single();
    return toSubtask(unwrap<SubtaskRow>(res));
  }

  async setSubtaskDone(id: string, isDone: boolean): Promise<void> {
    expectAffected(await supabase.from("subtasks").update({ is_done: isDone }).eq("id", id).select("id"));
  }

  async deleteSubtask(id: string): Promise<void> {
    expectAffected(await supabase.from("subtasks").delete().eq("id", id).select("id"));
  }

  async listComments(taskId: string): Promise<Comment[]> {
    const res = await supabase.from("comments").select("*").eq("task_id", taskId).order("created_at");
    return unwrap<CommentRow[]>(res).map(toComment);
  }

  async addComment(taskId: string, text: string): Promise<Comment> {
    // author_id defaults to auth.uid(); never send another user's id
    const res = await supabase.from("comments").insert({ task_id: taskId, text }).select("*").single();
    return toComment(unwrap<CommentRow>(res));
  }

  async deleteComment(id: string): Promise<void> {
    expectAffected(await supabase.from("comments").delete().eq("id", id).select("id"));
  }

  async addStatus(name: string, sortOrder: number): Promise<void> {
    // is_done and is_default stay false; the id is generated by the database
    check(await supabase.from("task_statuses").insert({ name, sort_order: sortOrder }));
  }

  async renameStatus(id: string, name: string): Promise<void> {
    expectAffected(await supabase.from("task_statuses").update({ name }).eq("id", id).select("id"));
  }

  async deleteStatus(id: string): Promise<void> {
    check(await supabase.rpc("delete_status", { p_status_id: id }));
  }

  async createProject(input: ProjectInput): Promise<void> {
    check(
      await supabase
        .from("projects")
        .insert({ name: input.name, description: input.description, color: input.color }),
    );
  }

  async updateProject(id: string, patch: Partial<ProjectInput> & { isArchived?: boolean }): Promise<void> {
    const columns: Record<string, unknown> = {};
    if (patch.name !== undefined) columns.name = patch.name;
    if (patch.description !== undefined) columns.description = patch.description;
    if (patch.color !== undefined) columns.color = patch.color;
    if (patch.isArchived !== undefined) columns.is_archived = patch.isArchived;
    expectAffected(await supabase.from("projects").update(columns).eq("id", id).select("id"));
  }

  async createTaskType(input: TaskTypeInput): Promise<void> {
    check(await supabase.from("task_types").insert({ name: input.name, color_hex: input.colorHex }));
  }

  async updateTaskType(id: string, patch: Partial<TaskTypeInput>): Promise<void> {
    const columns: Record<string, unknown> = {};
    if (patch.name !== undefined) columns.name = patch.name;
    if (patch.colorHex !== undefined) columns.color_hex = patch.colorHex;
    expectAffected(await supabase.from("task_types").update(columns).eq("id", id).select("id"));
  }

  async setMemberRole(userId: string, role: UserRole): Promise<void> {
    expectAffected(await supabase.from("profiles").update({ role }).eq("id", userId).select("id"));
  }

  async setMemberActive(userId: string, isActive: boolean): Promise<void> {
    check(await supabase.rpc("set_member_active", { p_user_id: userId, p_is_active: isActive }));
  }

  subscribe(tables: readonly RealtimeTable[], onChange: () => void): () => void {
    // A unique channel name per subscription; removed when the screen closes.
    const name = `taskflow-web-${tables.join("-")}-${++channelCounter}-${Math.random().toString(36).slice(2, 8)}`;
    let channel = supabase.channel(name);
    for (const table of tables) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange());
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }
}

export const taskRepository: TaskRepository = new SupabaseTaskRepository();
