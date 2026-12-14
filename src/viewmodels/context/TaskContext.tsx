// VIEWMODEL LAYER – TaskContext: stare partajată între Daily board, Backlog, Calendar, Task details
// și Administration. O singură sursă de adevăr => o modificare apare imediat în toate view-urile.
// Modificările simple sunt "optimiste" (UI se schimbă imediat); dacă baza de date refuză, se reîncarcă datele.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from "react";
import { TaskStatusName, type UserRole } from "../../domain/models/Enums";
import type {
  NewTaskInput, Project, ProjectInput, Task, TaskNote, TaskPatch, WorkspaceMember,
} from "../../domain/models/Task";
import type { User } from "../../domain/models/User";
import type { RescheduleNotice } from "../../domain/services/AutoRescheduleService";
import { todayISO } from "../../domain/services/DateUtils";
import { EMPTY_FILTERS, filterTasks, type TaskFilters } from "../../domain/services/TaskFilter";
import { taskRepository } from "../../infrastructure/api/SupabaseTaskRepository";
import type { TaskRepository } from "../../infrastructure/api/TaskRepository";
import { useAuth } from "./AuthContext";

interface TaskContextValue {
  loading: boolean;
  error: string | null;
  clearError: () => void;
  today: string;

  projects: Project[]; // toate (inclusiv arhivate)
  activeProjects: Project[];
  members: WorkspaceMember[];
  tasks: Task[];
  visibleTasks: Task[]; // după filtre
  filters: TaskFilters;
  setFilters: (patch: Partial<TaskFilters>) => void;
  resetFilters: () => void;

  notices: RescheduleNotice[];
  dismissNotices: () => void;

  /** RBAC: administratorul editează orice; membrul doar taskurile lui (asignat sau creat de el). */
  canEdit: (task: Task) => boolean;
  canDelete: (task: Task) => boolean;

  moveTask: (id: string, status: TaskStatusName) => void;
  rescheduleTask: (id: string, date: string) => void;
  updateTask: (id: string, patch: TaskPatch) => void;
  addTask: (input: NewTaskInput) => Promise<Task>;
  removeTask: (id: string) => Promise<void>;

  addSubtask: (taskId: string, title: string) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  removeSubtask: (taskId: string, subtaskId: string) => void;

  listNotes: (taskId: string) => Promise<TaskNote[]>;
  addNote: (taskId: string, body: string) => Promise<TaskNote>;

  createProject: (input: ProjectInput) => Promise<void>;
  updateProject: (id: string, patch: Partial<ProjectInput> & { archived?: boolean }) => void;
  setMemberRole: (userId: string, role: UserRole) => void;

  projectOf: (task: Task) => Project | undefined;
  memberName: (id: string) => string;
  memberFullName: (id: string) => string;
}

const TaskContext = createContext<TaskContextValue | null>(null);

export function TaskProvider({
  children,
  repository = taskRepository,
}: {
  children: ReactNode;
  repository?: TaskRepository;
}) {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <TaskProviderInner user={user} repository={repository}>
      {children}
    </TaskProviderInner>
  );
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function TaskProviderInner({
  user,
  repository,
  children,
}: {
  user: User;
  repository: TaskRepository;
  children: ReactNode;
}) {
  const [today] = useState(todayISO);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notices, setNotices] = useState<RescheduleNotice[]>([]);
  const [filters, setFiltersState] = useState<TaskFilters>(EMPTY_FILTERS);

  // ---- încărcare --------------------------------------------------------------------------
  const reload = useCallback(async () => {
    const ws = await repository.load();
    setProjects(ws.projects);
    setMembers(ws.members);
    setTasks(ws.tasks);
  }, [repository]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // întâi mutăm taskurile întârziate (Auto Reschedule), apoi citim datele
        const moved = await repository.rescheduleOverdue(today).catch(() => [] as RescheduleNotice[]);
        const ws = await repository.load();
        if (!active) return;
        setProjects(ws.projects);
        setMembers(ws.members);
        setTasks(ws.tasks);
        setNotices(moved);
      } catch (e) {
        if (active) setError(`Could not load your workspace: ${messageOf(e)}`);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [repository, today]);

  /** Rulează acțiunea în baza de date; dacă eșuează, arată eroarea și readuce datele reale. */
  const persist = useCallback(
    (action: () => Promise<unknown>) => {
      action().catch(async (e) => {
        setError(messageOf(e));
        try {
          await reload();
        } catch {
          /* rămâne mesajul de eroare */
        }
      });
    },
    [reload],
  );

  // ---- filtre -----------------------------------------------------------------------------
  const setFilters = useCallback(
    (patch: Partial<TaskFilters>) => setFiltersState((f) => ({ ...f, ...patch })),
    [],
  );
  const resetFilters = useCallback(() => setFiltersState(EMPTY_FILTERS), []);
  const dismissNotices = useCallback(() => setNotices([]), []);
  const clearError = useCallback(() => setError(null), []);

  // ---- permisiuni -------------------------------------------------------------------------
  const canEdit = useCallback(
    (t: Task) => user.canEditTask(t.assigneeIds) || t.createdBy === user.userId,
    [user],
  );
  const canDelete = useCallback(
    (t: Task) => user.canManageProjects() || t.createdBy === user.userId,
    [user],
  );

  // ---- taskuri ----------------------------------------------------------------------------
  const updateTask = useCallback(
    (id: string, patch: TaskPatch) => {
      const current = tasks.find((t) => t.id === id);
      if (!current || !canEdit(current)) return;
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      persist(() => repository.updateTask(id, patch));
    },
    [tasks, canEdit, persist, repository],
  );

  const moveTask = useCallback(
    (id: string, status: TaskStatusName) => updateTask(id, { status }),
    [updateTask],
  );
  const rescheduleTask = useCallback(
    (id: string, date: string) => updateTask(id, { scheduledDate: date }),
    [updateTask],
  );

  const addTask = useCallback(
    async (input: NewTaskInput): Promise<Task> => {
      const task = await repository.createTask(input, user.userId);
      setTasks((prev) => [...prev, task]);
      return task;
    },
    [repository, user.userId],
  );

  const removeTask = useCallback(
    async (id: string) => {
      await repository.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    },
    [repository],
  );

  // ---- subtaskuri -------------------------------------------------------------------------
  const addSubtask = useCallback(
    async (taskId: string, title: string) => {
      const current = tasks.find((t) => t.id === taskId);
      const sub = await repository.addSubtask(taskId, title, current?.subtasks.length ?? 0);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, sub] } : t)));
    },
    [tasks, repository],
  );

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      const sub = tasks.find((t) => t.id === taskId)?.subtasks.find((s) => s.id === subtaskId);
      if (!sub) return;
      const done = !sub.done;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, done } : s)) }
            : t,
        ),
      );
      persist(() => repository.setSubtaskDone(subtaskId, done));
    },
    [tasks, persist, repository],
  );

  const removeSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) } : t,
        ),
      );
      persist(() => repository.deleteSubtask(subtaskId));
    },
    [persist, repository],
  );

  // ---- note -------------------------------------------------------------------------------
  const listNotes = useCallback((taskId: string) => repository.listNotes(taskId), [repository]);
  const addNote = useCallback(
    (taskId: string, body: string) => repository.addNote(taskId, user.userId, body),
    [repository, user.userId],
  );

  // ---- administrare -----------------------------------------------------------------------
  const createProject = useCallback(
    async (input: ProjectInput) => {
      const project = await repository.createProject(input);
      setProjects((prev) => [...prev, project]);
    },
    [repository],
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectInput> & { archived?: boolean }) => {
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      persist(() => repository.updateProject(id, patch));
    },
    [persist, repository],
  );

  const setMemberRole = useCallback(
    (userId: string, role: UserRole) => {
      setMembers((prev) => prev.map((m) => (m.id === userId ? { ...m, role } : m)));
      persist(() => repository.setMemberRole(userId, role));
    },
    [persist, repository],
  );

  // ---- derivate ---------------------------------------------------------------------------
  const visibleTasks = useMemo(
    () => filterTasks(tasks, filters, user.userId),
    [tasks, filters, user.userId],
  );
  const activeProjects = useMemo(() => projects.filter((p) => !p.archived), [projects]);

  const projectOf = useCallback((t: Task) => projects.find((p) => p.id === t.projectId), [projects]);
  const memberName = useCallback(
    (id: string) => members.find((m) => m.id === id)?.name ?? "Unknown",
    [members],
  );
  const memberFullName = useCallback(
    (id: string) => members.find((m) => m.id === id)?.fullName ?? "Unknown",
    [members],
  );

  const value = useMemo<TaskContextValue>(
    () => ({
      loading, error, clearError, today,
      projects, activeProjects, members, tasks, visibleTasks,
      filters, setFilters, resetFilters,
      notices, dismissNotices,
      canEdit, canDelete,
      moveTask, rescheduleTask, updateTask, addTask, removeTask,
      addSubtask, toggleSubtask, removeSubtask,
      listNotes, addNote,
      createProject, updateProject, setMemberRole,
      projectOf, memberName, memberFullName,
    }),
    [
      loading, error, clearError, today,
      projects, activeProjects, members, tasks, visibleTasks,
      filters, setFilters, resetFilters,
      notices, dismissNotices,
      canEdit, canDelete,
      moveTask, rescheduleTask, updateTask, addTask, removeTask,
      addSubtask, toggleSubtask, removeSubtask,
      listNotes, addNote,
      createProject, updateProject, setMemberRole,
      projectOf, memberName, memberFullName,
    ],
  );

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTasks(): TaskContextValue {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error("useTasks must be used inside <TaskProvider>");
  return ctx;
}
