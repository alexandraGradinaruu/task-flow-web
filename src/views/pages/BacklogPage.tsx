// UC-01/UC-08 Backlog: every task once, in three sections (Scheduled, Recurring, Completed).
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import type { ScheduledTask } from "../../domain/models/Task";
import { fromISO } from "../../domain/services/DateUtils";
import { formatMinutes, recurrenceLabel, taskCode } from "../../domain/services/Formatting";
import { backlogSections } from "../../domain/services/Schedule";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useBacklog } from "../../viewmodels/hooks/useSchedule";
import { ChevronDown, PlusIcon } from "../components/common/icons";
import { PriorityText, StatusPill } from "../components/tasks/Badges";
import { FilterBar } from "../components/tasks/FilterBar";
import { taskHref } from "../components/tasks/TaskCard";

function TaskTable({ rows, dayLabel }: { rows: ScheduledTask[]; dayLabel: string }) {
  const { projectOf, typeOf, memberName } = useTasks();
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead>
          <tr className="bg-mint/70 text-xs text-muted">
            {["Task", "Status", "Priority", "Assignees", dayLabel, "Estimate"].map((h) => (
              <th key={h} scope="col" className="px-5 py-3.5 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => {
            const { task, occurrence } = item;
            const meta = [taskCode(task), projectOf(task)?.name, typeOf(task)?.name, task.recurrence && recurrenceLabel(task.recurrence)]
              .filter(Boolean)
              .join(" · ");
            return (
              <tr key={task.id} className="border-t border-line transition hover:bg-paper">
                <td className="px-5 py-3.5">
                  <Link to={taskHref(item)} className="text-[13px] font-medium text-ink hover:text-brand hover:underline">
                    {task.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted">{meta}</p>
                </td>
                <td className="px-5 py-3.5">
                  <StatusPill statusId={occurrence.statusId} />
                </td>
                <td className="px-5 py-3.5">
                  <PriorityText priority={task.priority} />
                </td>
                <td className="px-5 py-3.5 text-xs text-ink">{task.assigneeIds.map(memberName).join(" + ")}</td>
                <td className="px-5 py-3.5 text-xs text-muted">{format(fromISO(occurrence.date), "MMM d, yyyy")}</td>
                <td className="px-5 py-3.5 text-xs text-muted">{formatMinutes(task.estimatedMinutes)}</td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="px-5 py-8 text-center text-sm text-muted">
                No tasks here.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function BacklogPage() {
  const { doneIds } = useTasks();
  const { visible, loading, error } = useBacklog();
  const [showCompleted, setShowCompleted] = useState(false); // folded away by default
  const sections = useMemo(() => backlogSections(visible, doneIds), [visible, doneIds]);

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Backlog</h1>
          <p className="mt-2 text-sm text-muted">Every task, organized in one place.</p>
        </div>
        <Link
          to="/tasks/new"
          className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
        >
          <PlusIcon /> New task
        </Link>
      </div>

      <div className="mt-8">
        <FilterBar />
      </div>

      {error && <p role="alert" className="mt-6 rounded-xl bg-rose-soft px-5 py-3.5 text-sm text-rose-ink">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-muted">Loading…</p>
      ) : (
        <>
          <section className="mt-9">
            <h2 className="text-lg font-semibold text-ink">Scheduled</h2>
            <p className="mt-1 text-xs text-muted">One-time tasks not finished yet, earliest first.</p>
            <TaskTable rows={sections.scheduled} dayLabel="Day" />
          </section>

          <section className="mt-9">
            <h2 className="text-lg font-semibold text-ink">Recurring</h2>
            <p className="mt-1 text-xs text-muted">Shown with their next day.</p>
            <TaskTable rows={sections.recurring} dayLabel="Next day" />
          </section>

          <section className="mt-9">
            <button
              type="button"
              aria-expanded={showCompleted}
              onClick={() => setShowCompleted((v) => !v)}
              className="flex cursor-pointer items-center gap-2 text-lg font-semibold text-ink"
            >
              Completed <span className="text-sm font-normal text-muted">({sections.completed.length})</span>
              <ChevronDown className={`text-muted transition ${showCompleted ? "rotate-180" : ""}`} />
            </button>
            {showCompleted && <TaskTable rows={sections.completed} dayLabel="Day" />}
          </section>
        </>
      )}
    </div>
  );
}
