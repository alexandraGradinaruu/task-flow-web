// VIEWMODEL – scheduled tasks of a day or a date range (board, calendar, team workload/progress),
// loaded with the "range load" of the shared backend guide and kept current through Realtime.
import { useCallback, useMemo } from "react";
import type { ScheduledTask, TaskOccurrence } from "../../domain/models/Task";
import { scheduleBacklog, scheduleRange } from "../../domain/services/Schedule";
import { filterScheduled } from "../../domain/services/TaskFilter";
import type { RealtimeTable, TasksWithOccurrences } from "../../infrastructure/api/TaskRepository";
import { useTasks } from "../context/TaskContext";
import { useLiveQuery } from "./useLiveQuery";

/** A change to a recurring task can affect any day, so every task change reloads the whole range. */
export const TASK_TABLES: readonly RealtimeTable[] = ["tasks", "task_assignees", "task_occurrences"];

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Replaces or adds the stored occurrence (task_id, date). */
function upsertLocal(list: TaskOccurrence[], o: TaskOccurrence): TaskOccurrence[] {
  const rest = list.filter((x) => !(x.taskId === o.taskId && x.date === o.date));
  return [...rest, o];
}

function useStatusChange(setData: (u: (p: TasksWithOccurrences | null) => TasksWithOccurrences | null) => void, reload: () => void) {
  const { setStatus, setError } = useTasks();
  /** Updates the screen first, then writes; rolls back (reloads) if the write fails. */
  return useCallback(
    async (item: ScheduledTask, statusId: string) => {
      if (item.occurrence.statusId === statusId) return;
      const next = { ...item.occurrence, statusId };
      setData((d) => (d ? { ...d, occurrences: upsertLocal(d.occurrences, next) } : d));
      try {
        await setStatus(item.task.id, item.occurrence.date, statusId);
      } catch (e) {
        setError(messageOf(e));
        reload();
      }
    },
    [setData, setStatus, setError, reload],
  );
}

export function useSchedule(first: string, last: string) {
  const { repository, filters } = useTasks();
  const q = useLiveQuery(() => repository.loadRange(first, last), TASK_TABLES, `range:${first}:${last}`);

  const all = useMemo(
    () => (q.data ? scheduleRange(first, last, q.data.tasks, q.data.occurrences) : []),
    [q.data, first, last],
  );
  const visible = useMemo(() => filterScheduled(all, filters), [all, filters]);
  const changeStatus = useStatusChange(q.setData, q.reload);

  return { all, visible, loading: q.loading && !q.data, error: q.error, changeStatus };
}

export function useBacklog() {
  const { repository, filters, today } = useTasks();
  const q = useLiveQuery(() => repository.loadAll(), TASK_TABLES, "backlog");
  const all = useMemo(
    () => (q.data ? scheduleBacklog(q.data.tasks, q.data.occurrences, today) : []),
    [q.data, today],
  );
  const visible = useMemo(() => filterScheduled(all, filters), [all, filters]);
  return { all, visible, loading: q.loading && !q.data, error: q.error };
}

/**
 * One task on one day. For a one-time task the day is its single occurrence; for a recurring task
 * it is `date` (when the task falls on it) or else its next day on or after today.
 */
export function useTaskDetail(id: string, date: string | null) {
  const { repository, today } = useTasks();
  const q = useLiveQuery(() => repository.loadTask(id), TASK_TABLES, `task:${id}`);

  const item = useMemo<ScheduledTask | null>(() => {
    const task = q.data?.tasks[0];
    if (!q.data || !task) return null;
    if (task.recurrence && date) {
      const day = scheduleRange(date, date, [task], q.data.occurrences)[0];
      if (day) return day;
    }
    return scheduleBacklog([task], q.data.occurrences, today)[0] ?? null;
  }, [q.data, date, today]);

  const changeStatus = useStatusChange(q.setData, q.reload);
  return { item, loading: q.loading && !q.data, error: q.error, changeStatus };
}
