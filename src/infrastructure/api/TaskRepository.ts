// INFRASTRUCTURE – contractul de acces la date pentru taskuri, proiecte și membri.
// ViewModel-ul (TaskContext) depinde doar de această interfață; implementarea reală este
// SupabaseTaskRepository (Dependency Inversion).
import type { UserRole } from "../../domain/models/Enums";
import type {
  NewTaskInput,
  Project,
  ProjectInput,
  Subtask,
  Task,
  TaskNote,
  TaskPatch,
  Workspace,
} from "../../domain/models/Task";
import type { RescheduleNotice } from "../../domain/services/AutoRescheduleService";

export class RepositoryError extends Error {}

export interface TaskRepository {
  load(): Promise<Workspace>;
  /** Auto Reschedule: mută taskurile întârziate pe `today` și întoarce ce s-a mutat. */
  rescheduleOverdue(today: string): Promise<RescheduleNotice[]>;

  createTask(input: NewTaskInput, createdBy: string): Promise<Task>;
  updateTask(id: string, patch: TaskPatch): Promise<void>;
  deleteTask(id: string): Promise<void>;

  addSubtask(taskId: string, title: string, position: number): Promise<Subtask>;
  setSubtaskDone(id: string, done: boolean): Promise<void>;
  deleteSubtask(id: string): Promise<void>;

  listNotes(taskId: string): Promise<TaskNote[]>;
  addNote(taskId: string, authorId: string, body: string): Promise<TaskNote>;

  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, patch: Partial<ProjectInput> & { archived?: boolean }): Promise<void>;

  setMemberRole(userId: string, role: UserRole): Promise<void>;
}
