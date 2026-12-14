// VIEWMODEL LAYER – TaskContext: shared state of the signed-in workspace.
// Holds the reference data (statuses, types, projects, members) kept current through Realtime,
// the filters, the permission checks and every write. Task lists themselves are loaded per screen
// with useSchedule / useBacklog / useTaskDetail (see hooks/), as the shared backend guide describes.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from "react";
import type { UserRole } from "../../domain/models/Enums";
import type {
  Member, NewTaskInput, Project, ProjectInput, Task, TaskEdit, TaskStatus, TaskType, TaskTypeInput,
} from "../../domain/models/Task";
import { createUser, type User } from "../../domain/models/User";
import { todayISO } from "../../domain/services/DateUtils";
import { shortName } from "../../domain/services/Formatting";
import { doneStatusIds, isStatusNameTaken, orderForNewStatus, sortStatuses } from "../../domain/services/StatusOrder";
import { EMPTY_FILTERS, type TaskFilters } from "../../domain/services/TaskFilter";
import { taskRepository } from "../../infrastructure/api/SupabaseTaskRepository";
import type { RealtimeTable, TaskRepository } from "../../infrastructure/api/TaskRepository";
import { useAuth } from "./AuthContext";

export const RECURRING_MOVE_REFUSAL = "Recurring tasks follow their schedule and can't be moved.";

interface TaskContextValue {
  repository: TaskRepository;
  /** Bumped after each of this client's own writes, so the loaded lists reload. */
  dataVersion: number;
  loading: boolean;
  error: string | null;
  setError: (message: string | null) => void;
  today: string;
  /** The signed-in user, with the role from their current profiles row. */
  me: User;

  statuses: TaskStatus[]; // in workflow order
  doneIds: Set<string>;
  types: TaskType[];
  projects: Project[]; // all, archived included
  activeProjects: Project[];
  members: Member[]; // all, removed included
  activeMembers: Member[];

  filters: TaskFilters;
  setFilters: (patch: Partial<TaskFilters>) => void;
  resetFilters: () => void;

  canEdit: (task: Task) => boolean;
  canDelete: (task: Task) => boolean;

  // tasks
  createTask: (input: NewTaskInput) => Promise<Task>;
  updateTask: (id: string, edit: TaskEdit) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  setAssignees: (taskId: string, userIds: string[]) => Promise<void>;
  setStatus: (taskId: string, date: string, statusId: string) => Promise<void>;
  /** Moves a one-time task's day. Refuses recurring tasks. */
  moveTask: (task: Task, from: string, to: string) => Promise<void>;

  // statuses
  addStatus: (name: string) => Promise<void>;
  renameStatus: (id: string, name: string) => Promise<void>;
  deleteStatus: (id: string) => Promise<void>;

  // administration
  createProject: (input: ProjectInput) => Promise<void>;
  updateProject: (id: string, patch: Partial<ProjectInput> & { isArchived?: boolean }) => Promise<void>;
  createTaskType: (input: TaskTypeInput) => Promise<void>;
  updateTaskType: (id: string, patch: Partial<TaskTypeInput>) => Promise<void>;
  setMemberRole: (userId: string, role: UserRole) => Promise<void>;
  setMemberActive: (userId: string, isActive: boolean) => Promise<void>;

  // lookups
  projectOf: (task: Task) => Project | undefined;
  typeOf: (task: Task) => TaskType | undefined;
  statusName: (id: string) => string;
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

/** Loads one list of reference data and reloads it on every realtime change of its table. */
function useReferenceList<T>(repository: TaskRepository, table: RealtimeTable, load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await load());
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoaded(true);
    }
  }, [repository]);

  useEffect(() => {
    void reload();
    return repository.subscribe([table], () => void reload());
  }, [repository, table, reload]);

  return { items, loaded, error, reload };
}

function TaskProviderInner({
  user,
  repository,
  children,
}: {
  user: User;
  repository: TaskRepository;
  children: ReactNode;
}) {
  const { signOut } = useAuth();
  const [today] = useState(todayISO);
  const [dataVersion, setDataVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [overdueDone, setOverdueDone] = useState(false);
  const [filters, setFiltersState] = useState<TaskFilters>(EMPTY_FILTERS);

  const statusList = useReferenceList(repository, "task_statuses", () => repository.loadStatuses());
  const typeList = useReferenceList(repository, "task_types", () => repository.loadTypes());
  const projectList = useReferenceList(repository, "projects", () => repository.loadProjects());
  const memberList = useReferenceList(repository, "profiles", () => repository.loadMembers());

  // The end-of-day rule: run by the database every hour, and by each client when its main
  // screen opens, with the device's local date. Clients never move or escalate tasks themselves.
  useEffect(() => {
    let active = true;
    repository
      .processOverdueTasks(today)
      .catch((e) => active && setError(`Could not run the end-of-day rule: ${messageOf(e)}`))
      .finally(() => active && setOverdueDone(true));
    return () => {
      active = false;
    };
  }, [repository, today]);

  const loading =
    !overdueDone || !statusList.loaded || !typeList.loaded || !projectList.loaded || !memberList.loaded;
  const loadError = statusList.error ?? typeList.error ?? projectList.error ?? memberList.error;

  // ---- current user -----------------------------------------------------------------------
  const myProfile = memberList.items.find((m) => m.id === user.userId);
  const me = useMemo(
    () =>
      myProfile
        ? createUser({ userId: user.userId, fullName: myProfile.fullName, email: user.email, role: myProfile.role })
        : user,
    [user, myProfile],
  );
  // An admin removed this member while they were signed in.
  useEffect(() => {
    if (myProfile && !myProfile.isActive) void signOut();
  }, [myProfile, signOut]);

  // ---- derived reference data -------------------------------------------------------------
  const statuses = useMemo(() => sortStatuses(statusList.items), [statusList.items]);
  const doneIds = useMemo(() => doneStatusIds(statuses), [statuses]);
  const types = typeList.items;
  const projects = projectList.items;
  const members = memberList.items;
  const activeProjects = useMemo(() => projects.filter((p) => !p.isArchived), [projects]);
  const activeMembers = useMemo(() => members.filter((m) => m.isActive), [members]);

  // ---- filters ----------------------------------------------------------------------------
  const setFilters = useCallback(
    (patch: Partial<TaskFilters>) => setFiltersState((f) => ({ ...f, ...patch })),
    [],
  );
  const resetFilters = useCallback(() => setFiltersState(EMPTY_FILTERS), []);

  // ---- permissions (mirror of row-level security; the database enforces them) -------------
  const canEdit = useCallback((t: Task) => me.canEditTask(t), [me]);
  const canDelete = useCallback((t: Task) => me.canDeleteTask(t), [me]);

  /** Runs a write, then makes every loaded list reload. Errors propagate to the caller. */
  const write = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
    } finally {
      setDataVersion((v) => v + 1);
    }
  }, []);

  // ---- tasks ------------------------------------------------------------------------------
  const createTask = useCallback(
    async (input: NewTaskInput) => {
      let created: Task | null = null;
      await write(async () => {
        created = await repository.createTask(input);
      });
      return created!;
    },
    [repository, write],
  );
  const updateTask = useCallback(
    (id: string, edit: TaskEdit) => write(() => repository.updateTask(id, edit)),
    [repository, write],
  );
  const deleteTask = useCallback((id: string) => write(() => repository.deleteTask(id)), [repository, write]);
  const setAssignees = useCallback(
    (taskId: string, userIds: string[]) => write(() => repository.setTaskAssignees(taskId, userIds)),
    [repository, write],
  );
  const setStatus = useCallback(
    (taskId: string, date: string, statusId: string) =>
      write(() => repository.setOccurrenceStatus(taskId, date, statusId)),
    [repository, write],
  );
  const moveTask = useCallback(
    async (task: Task, from: string, to: string) => {
      if (task.recurrence) throw new Error(RECURRING_MOVE_REFUSAL);
      if (from === to) return;
      await write(() => repository.moveOccurrence(task.id, from, to));
    },
    [repository, write],
  );

  // ---- statuses ---------------------------------------------------------------------------
  const addStatus = useCallback(
    async (name: string) => {
      const n = name.trim();
      if (!n) throw new Error("Enter a status name.");
      if (isStatusNameTaken(statuses, n)) throw new Error("A status with this name already exists.");
      await repository.addStatus(n, orderForNewStatus(statuses));
      await statusList.reload();
    },
    [repository, statuses, statusList],
  );
  const renameStatus = useCallback(
    async (id: string, name: string) => {
      const n = name.trim();
      if (!n) throw new Error("Enter a status name.");
      if (isStatusNameTaken(statuses, n, id)) throw new Error("A status with this name already exists.");
      await repository.renameStatus(id, n);
      await statusList.reload();
    },
    [repository, statuses, statusList],
  );
  const deleteStatus = useCallback(
    async (id: string) => {
      await write(() => repository.deleteStatus(id));
      await statusList.reload();
    },
    [repository, write, statusList],
  );

  // ---- administration ---------------------------------------------------------------------
  const createProject = useCallback(
    async (input: ProjectInput) => {
      await repository.createProject(input);
      await projectList.reload();
    },
    [repository, projectList],
  );
  const updateProject = useCallback(
    async (id: string, patch: Partial<ProjectInput> & { isArchived?: boolean }) => {
      await repository.updateProject(id, patch);
      await projectList.reload();
    },
    [repository, projectList],
  );
  const createTaskType = useCallback(
    async (input: TaskTypeInput) => {
      await repository.createTaskType(input);
      await typeList.reload();
    },
    [repository, typeList],
  );
  const updateTaskType = useCallback(
    async (id: string, patch: Partial<TaskTypeInput>) => {
      await repository.updateTaskType(id, patch);
      await typeList.reload();
    },
    [repository, typeList],
  );
  const setMemberRole = useCallback(
    async (userId: string, role: UserRole) => {
      try {
        await repository.setMemberRole(userId, role);
      } finally {
        await memberList.reload();
      }
    },
    [repository, memberList],
  );
  const setMemberActive = useCallback(
    async (userId: string, isActive: boolean) => {
      try {
        await write(() => repository.setMemberActive(userId, isActive));
      } finally {
        await memberList.reload();
      }
    },
    [repository, write, memberList],
  );

  // ---- lookups ----------------------------------------------------------------------------
  const projectOf = useCallback((t: Task) => projects.find((p) => p.id === t.projectId), [projects]);
  const typeOf = useCallback((t: Task) => types.find((x) => x.id === t.typeId), [types]);
  const statusName = useCallback((id: string) => statuses.find((s) => s.id === id)?.name ?? id, [statuses]);
  const memberFullName = useCallback(
    (id: string) => members.find((m) => m.id === id)?.fullName ?? "Unknown",
    [members],
  );
  const memberName = useCallback((id: string) => shortName(memberFullName(id)), [memberFullName]);

  const value: TaskContextValue = {
    repository, dataVersion, loading,
    error: error ?? (loadError ? `Could not load your workspace: ${loadError}` : null),
    setError, today, me,
    statuses, doneIds, types, projects, activeProjects, members, activeMembers,
    filters, setFilters, resetFilters,
    canEdit, canDelete,
    createTask, updateTask, deleteTask, setAssignees, setStatus, moveTask,
    addStatus, renameStatus, deleteStatus,
    createProject, updateProject, createTaskType, updateTaskType, setMemberRole, setMemberActive,
    projectOf, typeOf, statusName, memberName, memberFullName,
  };

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTasks(): TaskContextValue {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error("useTasks must be used inside <TaskProvider>");
  return ctx;
}
