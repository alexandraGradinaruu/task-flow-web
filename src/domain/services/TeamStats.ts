// MODEL LAYER – workload and progress (Flutter: workload_by_member.dart, progress_of.dart).
import type { ScheduledTask } from "../models/Task";

export interface Workload {
  taskCount: number;
  minutes: number;
}

export interface Progress {
  done: number;
  total: number;
}

/**
 * Unfinished scheduled tasks per assignee id. A task with several assignees counts fully for
 * each. Use the range today..today+6.
 */
export function workloadByMember(
  scheduled: Iterable<ScheduledTask>,
  doneStatusIds: ReadonlySet<string>,
): Map<string, Workload> {
  const out = new Map<string, Workload>();
  for (const item of scheduled) {
    if (doneStatusIds.has(item.occurrence.statusId)) continue;
    for (const memberId of item.task.assigneeIds) {
      const cur = out.get(memberId) ?? { taskCount: 0, minutes: 0 };
      out.set(memberId, {
        taskCount: cur.taskCount + 1,
        minutes: cur.minutes + item.task.estimatedMinutes,
      });
    }
  }
  return out;
}

/** How many scheduled tasks are finished out of all; every day of a recurring task counts. */
export function progressOf(scheduled: Iterable<ScheduledTask>, doneStatusIds: ReadonlySet<string>): Progress {
  let done = 0;
  let total = 0;
  for (const item of scheduled) {
    total++;
    if (doneStatusIds.has(item.occurrence.statusId)) done++;
  }
  return { done, total };
}
