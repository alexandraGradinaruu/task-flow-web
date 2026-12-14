// INFRASTRUCTURE – implementarea Supabase a TaskRepository.
// Regulile de acces (cine poate scrie ce) sunt aplicate în baza de date prin RLS
// (vezi supabase/migration_taskflow.sql); aici doar transformăm rândurile în obiecte de domeniu.
import { PriorityLevel, RecurrenceFrequency, TaskStatusName, UserRole } from "../../domain/models/Enums";
import {
  TaskType,
  type NewTaskInput,
  type Project,
  type ProjectInput,
  type Subtask,
  type Task,
  type TaskNote,
  type TaskPatch,
  type Workspace,
  type WorkspaceMember,
} from "../../domain/models/Task";
import type { RescheduleNotice } from "../../domain/services/AutoRescheduleService";
import { shortName } from "../../domain/services/Formatting";
import { supabase } from "./supabaseClient";
import { RepositoryError, type TaskRepository } from "./TaskRepository";

// ---- tipuri ale rândurilor din baza de date -------------------------------------------------
interface ProjectRow {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: boolean;
}
interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  role: string;
}
interface SubtaskRow {
  id: string;
  title: string;
  done: boolean;
  position: number;
}
interface TaskRow {
  id: string;
  task_number: number;
  title: string;
  description: string;
  type: string;
  project_id: string;
  priority: string;
  status: string;
  scheduled_date: string;
  start_time: string;
  duration_minutes: number;
  recurrence: string | null;
  created_by: string;
  task_assignees?: { user_id: string }[];
  subtasks?: SubtaskRow[];
}
interface NoteRow {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  created_at: string;
}
interface RescheduleRow {
  out_task_id: string;
  out_title: string;
  out_old_priority: string;
  out_new_priority: string;
}

// ---- utilitare ------------------------------------------------------------------------------
type DbError = { message: string } | null;

function unwrap<T>(res: { data: T | null; error: DbError }): T {
  if (res.error) throw new RepositoryError(res.error.message);
  return res.data as T;
}

/** UPDATE/DELETE blocat de RLS nu dă eroare, ci 0 rânduri: îl transformăm într-o eroare clară. */
function expectAffected(res: { data: unknown[] | null; error: DbError }, action: string): void {
  if (res.error) throw new RepositoryError(res.error.message);
  if (!res.data || res.data.length === 0) {
    throw new RepositoryError(`You don't have permission to ${action}.`);
  }
}

const toSubtask = (r: SubtaskRow): Subtask => ({ id: r.id, title: r.title, done: r.done });

function toTask(r: TaskRow): Task {
  return {
    id: r.id,
    code: `TF-${r.task_number}`,
    title: r.title,
    description: r.description,
    type: r.type as TaskType,
    projectId: r.project_id,
    priority: r.priority as PriorityLevel,
    status: r.status as TaskStatusName,
    assigneeIds: (r.task_assignees ?? []).map((a) => a.user_id),
    scheduledDate: r.scheduled_date,
    startTime: r.start_time.slice(0, 5), // "09:00:00" -> "09:00"
    durationMinutes: r.duration_minutes,
    recurrence: (r.recurrence as RecurrenceFrequency | null) ?? null,
    subtasks: [...(r.subtasks ?? [])].sort((a, b) => a.position - b.position).map(toSubtask),
    createdBy: r.created_by,
  };
}

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  name: r.name,
  description: r.description,
  color: r.color,
  archived: r.archived,
});

const toMember = (r: ProfileRow): WorkspaceMember => ({
  id: r.id,
  name: shortName(r.full_name),
  fullName: r.full_name,
  email: r.email ?? "",
  role: r.role === UserRole.ADMINISTRATOR ? UserRole.ADMINISTRATOR : UserRole.TEAM_MEMBER,
});

const toNote = (r: NoteRow): TaskNote => ({
  id: r.id,
  taskId: r.task_id,
  authorId: r.author_id,
  body: r.body,
  createdAt: r.created_at,
});

/** Câmpurile din domeniu -> coloanele din tabelul tasks. */
const PATCH_COLUMNS: Record<keyof TaskPatch, string> = {
  title: "title",
  description: "description",
  type: "type",
  projectId: "project_id",
  priority: "priority",
  status: "status",
  scheduledDate: "scheduled_date",
  startTime: "start_time",
  durationMinutes: "duration_minutes",
  recurrence: "recurrence",
};

// ---- implementarea --------------------------------------------------------------------------
export class SupabaseTaskRepository implements TaskRepository {
  async load(): Promise<Workspace> {
    const [projects, profiles, tasks] = await Promise.all([
      supabase.from("projects").select("id, name, description, color, archived").order("created_at"),
      supabase.from("profiles").select("id, full_name, email, role").order("full_name"),
      supabase
        .from("tasks")
        .select("*, task_assignees(user_id), subtasks(id, title, done, position)")
        .order("scheduled_date")
        .order("start_time"),
    ]);

    return {
      projects: (unwrap(projects) as unknown as ProjectRow[]).map(toProject),
      members: (unwrap(profiles) as unknown as ProfileRow[]).map(toMember),
      tasks: (unwrap(tasks) as unknown as TaskRow[]).map(toTask),
    };
  }

  async rescheduleOverdue(today: string): Promise<RescheduleNotice[]> {
    const res = await supabase.rpc("reschedule_overdue", { p_today: today });
    const rows = (unwrap(res) ?? []) as unknown as RescheduleRow[];
    return rows.map((r) => ({
      taskId: r.out_task_id,
      title: r.out_title,
      from: r.out_old_priority as PriorityLevel,
      to: r.out_new_priority as PriorityLevel,
    }));
  }

  async createTask(input: NewTaskInput, createdBy: string): Promise<Task> {
    const inserted = await supabase
      .from("tasks")
      .insert({
        title: input.title,
        description: input.description,
        type: input.type,
        project_id: input.projectId,
        priority: input.priority,
        scheduled_date: input.scheduledDate,
        start_time: input.startTime,
        duration_minutes: input.durationMinutes,
        recurrence: input.recurrence,
        created_by: createdBy,
      })
      .select("*")
      .single();
    const row = unwrap(inserted) as unknown as TaskRow;

    try {
      if (input.assigneeIds.length > 0) {
        const a = await supabase
          .from("task_assignees")
          .insert(input.assigneeIds.map((user_id) => ({ task_id: row.id, user_id })));
        if (a.error) throw new RepositoryError(a.error.message);
      }
      let subtasks: SubtaskRow[] = [];
      if (input.subtasks.length > 0) {
        const s = await supabase
          .from("subtasks")
          .insert(input.subtasks.map((title, position) => ({ task_id: row.id, title, position })))
          .select("id, title, done, position");
        subtasks = unwrap(s) as unknown as SubtaskRow[];
      }
      return toTask({
        ...row,
        task_assignees: input.assigneeIds.map((user_id) => ({ user_id })),
        subtasks,
      });
    } catch (err) {
      await supabase.from("tasks").delete().eq("id", row.id); // nu lăsăm un task pe jumătate creat
      throw err;
    }
  }

  async updateTask(id: string, patch: TaskPatch): Promise<void> {
    const columns: Record<string, unknown> = {};
    for (const key of Object.keys(patch) as (keyof TaskPatch)[]) {
      if (patch[key] !== undefined) columns[PATCH_COLUMNS[key]] = patch[key];
    }
    if (Object.keys(columns).length === 0) return;
    expectAffected(await supabase.from("tasks").update(columns).eq("id", id).select("id"), "change this task");
  }

  async deleteTask(id: string): Promise<void> {
    expectAffected(await supabase.from("tasks").delete().eq("id", id).select("id"), "delete this task");
  }

  async addSubtask(taskId: string, title: string, position: number): Promise<Subtask> {
    const res = await supabase
      .from("subtasks")
      .insert({ task_id: taskId, title, position })
      .select("id, title, done, position")
      .single();
    return toSubtask(unwrap(res) as unknown as SubtaskRow);
  }

  async setSubtaskDone(id: string, done: boolean): Promise<void> {
    expectAffected(await supabase.from("subtasks").update({ done }).eq("id", id).select("id"), "change this subtask");
  }

  async deleteSubtask(id: string): Promise<void> {
    expectAffected(await supabase.from("subtasks").delete().eq("id", id).select("id"), "remove this subtask");
  }

  async listNotes(taskId: string): Promise<TaskNote[]> {
    const res = await supabase
      .from("task_notes")
      .select("id, task_id, author_id, body, created_at")
      .eq("task_id", taskId)
      .order("created_at");
    return (unwrap(res) as unknown as NoteRow[]).map(toNote);
  }

  async addNote(taskId: string, authorId: string, body: string): Promise<TaskNote> {
    const res = await supabase
      .from("task_notes")
      .insert({ task_id: taskId, author_id: authorId, body })
      .select("id, task_id, author_id, body, created_at")
      .single();
    return toNote(unwrap(res) as unknown as NoteRow);
  }

  async createProject(input: ProjectInput): Promise<Project> {
    const res = await supabase
      .from("projects")
      .insert({ name: input.name, description: input.description, color: input.color })
      .select("id, name, description, color, archived")
      .single();
    return toProject(unwrap(res) as unknown as ProjectRow);
  }

  async updateProject(id: string, patch: Partial<ProjectInput> & { archived?: boolean }): Promise<void> {
    expectAffected(await supabase.from("projects").update(patch).eq("id", id).select("id"), "change this project");
  }

  async setMemberRole(userId: string, role: UserRole): Promise<void> {
    expectAffected(await supabase.from("profiles").update({ role }).eq("id", userId).select("id"), "change roles");
  }
}

export const taskRepository: TaskRepository = new SupabaseTaskRepository();
