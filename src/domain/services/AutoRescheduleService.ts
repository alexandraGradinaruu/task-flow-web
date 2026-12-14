// MODEL LAYER – AutoRescheduleService (cerința: task-urile nefinalizate trec pe ziua următoare,
// cu prioritatea ridicată cu un nivel, maximum HIGH). În aplicația finală rulează la 23:59 pe server;
// aici se aplică la încărcare, ca să se vadă comportamentul.
import { escalateOneLevel, TaskStatusName, type PriorityLevel } from "../models/Enums";
import type { Task } from "../models/Task";

export interface RescheduleNotice {
  taskId: string;
  title: string;
  from: PriorityLevel;
  to: PriorityLevel;
}

export function rescheduleUnfinished(
  tasks: Task[],
  today: string,
): { tasks: Task[]; notices: RescheduleNotice[] } {
  const notices: RescheduleNotice[] = [];
  const result = tasks.map((t) => {
    const overdue =
      t.status !== TaskStatusName.COMPLETED && t.recurrence === null && t.scheduledDate < today;
    if (!overdue) return t;
    const priority = escalateOneLevel(t.priority);
    notices.push({ taskId: t.id, title: t.title, from: t.priority, to: priority });
    return { ...t, scheduledDate: today, priority };
  });
  return { tasks: result, notices };
}
