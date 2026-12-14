import { useNavigate } from "react-router-dom";
import { TaskStatusName } from "../../../domain/models/Enums";
import type { Task } from "../../../domain/models/Task";
import { recurrenceLabel } from "../../../domain/services/Formatting";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { PriorityBadge } from "./Badges";

export function TaskCard({ task, dragging }: { task: Task; dragging?: boolean }) {
  const navigate = useNavigate();
  const { projectOf, memberName, canEdit } = useTasks();
  const editable = canEdit(task);
  const done = task.subtasks.filter((s) => s.done).length;
  const allDone = task.subtasks.length > 0 && done === task.subtasks.length;

  return (
    <article
      onClick={() => navigate(`/tasks/${task.id}`)}
      title={editable ? undefined : "Only the assignees or an administrator can change this task"}
      className={`rounded-xl border bg-white p-4 text-left transition ${
        dragging ? "border-brand shadow-lg" : "border-line shadow-xs"
      } ${editable ? "cursor-grab" : "cursor-default"} ${
        task.status === TaskStatusName.COMPLETED ? "opacity-95" : ""
      }`}
    >
      <p className="text-[11px] text-muted">
        {task.code} <span className="mx-0.5">/</span> {projectOf(task)?.name}
      </p>
      <h3 className="mt-2 text-sm font-semibold text-ink">{task.title}</h3>

      <div className="mt-4 flex items-center gap-3 text-xs">
        <PriorityBadge priority={task.priority} />
        <span className="text-muted">{task.type}</span>
        <span className="ml-auto text-muted">{task.durationMinutes} min</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
        <span className="truncate">{task.assigneeIds.map(memberName).join(" + ")}</span>
        {task.subtasks.length > 0 ? (
          <span className={allDone ? "font-medium text-brand" : ""}>
            {done} / {task.subtasks.length} subtasks
          </span>
        ) : task.recurrence ? (
          <span>Recurring · {recurrenceLabel(task.recurrence)}</span>
        ) : null}
      </div>
    </article>
  );
}
