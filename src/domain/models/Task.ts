// MODEL LAYER – Task, Project, Subtask (conform diagramei UML)
import { PriorityLevel, RecurrenceFrequency, TaskStatusName, UserRole } from "./Enums";

export enum TaskType {
  DEVELOPMENT = "Development",
  PLANNING = "Planning",
  DESIGN = "Design",
  MEETING = "Meeting",
}

export const TASK_TYPES: TaskType[] = Object.values(TaskType);

/** Ordinea coloanelor din Daily board. */
export const STATUS_ORDER: TaskStatusName[] = [
  TaskStatusName.TODO,
  TaskStatusName.IN_PROGRESS,
  TaskStatusName.COMPLETED,
];

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: boolean;
}

export interface WorkspaceMember {
  id: string;
  name: string; // format scurt: "Elena K."
  fullName: string;
  email: string;
  role: UserRole;
}

export interface TaskNote {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string; // ISO timestamp
}

/** Datele sunt ISO "YYYY-MM-DD", orele "HH:mm" (fără probleme de fus orar). */
export interface Task {
  id: string;
  code: string; // ex. "TF-101"
  title: string;
  description: string;
  type: TaskType;
  projectId: string;
  priority: PriorityLevel;
  status: TaskStatusName;
  assigneeIds: string[];
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  recurrence: RecurrenceFrequency | null;
  subtasks: Subtask[];
  createdBy: string;
}

/** Datele din formularul "New task": subtaskurile sunt doar titluri, restul îl completează baza de date. */
export type NewTaskInput = Omit<Task, "id" | "code" | "status" | "createdBy" | "subtasks"> & {
  subtasks: string[];
};

/** Câmpurile care se pot modifica pe un task existent (pagina Task details, board, calendar). */
export type TaskPatch = Partial<
  Pick<
    Task,
    | "title"
    | "description"
    | "type"
    | "projectId"
    | "priority"
    | "status"
    | "scheduledDate"
    | "startTime"
    | "durationMinutes"
    | "recurrence"
  >
>;

export interface ProjectInput {
  name: string;
  description: string;
  color: string;
}

export interface Workspace {
  projects: Project[];
  members: WorkspaceMember[];
  tasks: Task[];
}
