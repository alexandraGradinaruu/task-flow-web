import type { Priority } from "../../../domain/models/Enums";
import { STATUS_IN_PROGRESS } from "../../../domain/models/Enums";
import { priorityLabel } from "../../../domain/services/Formatting";
import { useTasks } from "../../../viewmodels/context/TaskContext";

const BADGE: Record<Priority, string> = {
  low: "bg-mint text-brand",
  medium: "bg-amber-soft text-amber-ink",
  high: "bg-rose-soft text-rose-ink",
};

const TEXT: Record<Priority, string> = {
  low: "text-brand",
  medium: "text-amber-ink",
  high: "text-rose-ink",
};

/** Colour plus text, never colour alone. `raised` shows the end-of-day arrow ("↑ High"). */
export function PriorityBadge({ priority, raised }: { priority: Priority; raised?: boolean }) {
  return (
    <span className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${BADGE[priority]}`}>
      {raised && <span aria-label="raised">↑ </span>}
      {priorityLabel(priority)}
    </span>
  );
}

export function PriorityText({ priority, raised }: { priority: Priority; raised?: boolean }) {
  return (
    <span className={`text-xs font-medium ${TEXT[priority]}`}>
      {raised && "↑ "}
      {priorityLabel(priority)}
    </span>
  );
}

/** A status read from task_statuses; finished statuses are green, in-progress blue. */
export function StatusPill({ statusId }: { statusId: string }) {
  const { statuses, statusName } = useTasks();
  const status = statuses.find((s) => s.id === statusId);
  const style = status?.isDone
    ? "bg-mint text-brand"
    : statusId === STATUS_IN_PROGRESS
      ? "bg-sky-soft text-sky-ink"
      : "bg-paper text-muted ring-1 ring-line";
  return (
    <span className={`inline-block rounded-md px-3 py-1.5 text-[11px] font-medium ${style}`}>
      {statusName(statusId)}
    </span>
  );
}

export function TypeLabel({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
      {name}
    </span>
  );
}
