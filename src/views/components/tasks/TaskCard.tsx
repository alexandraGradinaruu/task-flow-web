import { useNavigate } from "react-router-dom";
import type { ScheduledTask } from "../../../domain/models/Task";
import {
  escalationNote, formatMinutes, recurrenceLabel, taskCode, wasMovedTo,
} from "../../../domain/services/Formatting";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { PriorityBadge, TypeLabel } from "./Badges";

/** Link to a task on one day (the day matters for recurring tasks). */
export function taskHref(item: ScheduledTask): string {
  return `/tasks/${item.task.id}?date=${item.occurrence.date}`;
}

export function TaskCard({ item, dragging }: { item: ScheduledTask; dragging?: boolean }) {
  const navigate = useNavigate();
  const { projectOf, typeOf, memberName, canEdit, doneIds } = useTasks();
  const { task, occurrence } = item;
  const editable = canEdit(task);
  const project = projectOf(task);
  const type = typeOf(task);
  const note = escalationNote(task, occurrence.date);
  const done = doneIds.has(occurrence.statusId);

  return (
    <article
      onClick={() => navigate(taskHref(item))}
      title={editable ? undefined : "Only its creator, its assignees or an admin can change this task"}
      className={`rounded-xl border bg-white p-4 text-left transition ${
        dragging ? "border-brand shadow-lg" : "border-line shadow-xs"
      } ${editable ? "cursor-grab" : "cursor-pointer"} ${done ? "opacity-80" : ""}`}
    >
      <p className="text-[11px] text-muted">
        {taskCode(task)}
        {project && (
          <>
            <span className="mx-0.5"> / </span>
            {project.name}
          </>
        )}
      </p>
      <h3 className="mt-2 text-sm font-semibold text-ink">{task.title}</h3>

      {note && <p className="mt-2 text-[11px] font-medium text-amber-ink">{note}</p>}

      <div className="mt-4 flex items-center gap-3 text-xs">
        <PriorityBadge priority={task.priority} raised={wasMovedTo(task, occurrence.date)} />
        {type && <TypeLabel name={type.name} color={type.colorHex} />}
        <span className="ml-auto text-muted">{formatMinutes(task.estimatedMinutes)}</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
        <span className="truncate">{task.assigneeIds.map(memberName).join(" + ")}</span>
        {task.recurrence && <span className="shrink-0">↻ {recurrenceLabel(task.recurrence)}</span>}
      </div>
    </article>
  );
}
