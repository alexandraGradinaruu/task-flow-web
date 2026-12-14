import { PriorityLevel, TaskStatusName } from "../../../domain/models/Enums";
import { priorityLabel } from "../../../domain/services/Formatting";

const BADGE: Record<PriorityLevel, string> = {
  [PriorityLevel.LOW]: "bg-mint text-brand",
  [PriorityLevel.MEDIUM]: "bg-amber-soft text-amber-ink",
  [PriorityLevel.HIGH]: "bg-rose-soft text-rose-ink",
};

const TEXT: Record<PriorityLevel, string> = {
  [PriorityLevel.LOW]: "text-brand",
  [PriorityLevel.MEDIUM]: "text-amber-ink",
  [PriorityLevel.HIGH]: "text-rose-ink",
};

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  return (
    <span className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${BADGE[priority]}`}>
      {priorityLabel(priority)}
    </span>
  );
}

export function PriorityText({ priority }: { priority: PriorityLevel }) {
  return <span className={`text-xs font-medium ${TEXT[priority]}`}>{priorityLabel(priority)}</span>;
}

const PILL: Record<TaskStatusName, string> = {
  [TaskStatusName.TODO]: "bg-paper text-muted ring-1 ring-line",
  [TaskStatusName.IN_PROGRESS]: "bg-sky-soft text-sky-ink",
  [TaskStatusName.COMPLETED]: "bg-mint text-brand",
};

export function StatusPill({ status }: { status: TaskStatusName }) {
  return (
    <span className={`inline-block rounded-md px-3 py-1.5 text-[11px] font-medium ${PILL[status]}`}>
      {status}
    </span>
  );
}
