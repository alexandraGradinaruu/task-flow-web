import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { fromISO } from "../../domain/services/DateUtils";
import { recurrenceLabel } from "../../domain/services/Formatting";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { PlusIcon } from "../components/common/icons";
import { PriorityText, StatusPill } from "../components/tasks/Badges";
import { FilterBar } from "../components/tasks/FilterBar";

const PAGE_SIZE = 10;

export default function BacklogPage() {
  const { visibleTasks, projectOf, memberName } = useTasks();
  const [page, setPage] = useState(1);

  const sorted = useMemo(
    () =>
      [...visibleTasks].sort(
        (a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.startTime.localeCompare(b.startTime),
      ),
    [visibleTasks],
  );

  const projectCount = new Set(sorted.map((t) => t.projectId)).size;
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const first = (current - 1) * PAGE_SIZE;
  const rows = sorted.slice(first, first + PAGE_SIZE);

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

      <h2 className="mt-9 text-lg font-semibold text-ink">All tasks</h2>
      <p className="mt-1 text-xs text-muted">
        {sorted.length} {sorted.length === 1 ? "task" : "tasks"} across {projectCount}{" "}
        {projectCount === 1 ? "project" : "projects"}
      </p>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="bg-mint/70 text-xs text-muted">
              {["Task", "Status", "Priority", "Assignee", "Scheduled", "Duration"].map((h) => (
                <th key={h} scope="col" className="px-5 py-3.5 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-line transition hover:bg-paper">
                <td className="px-5 py-3.5">
                  <Link to={`/tasks/${t.id}`} className="text-[13px] font-medium text-ink hover:text-brand hover:underline">
                    {t.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {t.code} · {projectOf(t)?.name} · {t.type}
                    {t.recurrence ? ` · ${recurrenceLabel(t.recurrence)}` : ""}
                  </p>
                </td>
                <td className="px-5 py-3.5">
                  <StatusPill status={t.status} />
                </td>
                <td className="px-5 py-3.5">
                  <PriorityText priority={t.priority} />
                </td>
                <td className="px-5 py-3.5 text-xs text-ink">{t.assigneeIds.map(memberName).join(" + ")}</td>
                <td className="px-5 py-3.5 text-xs text-muted">{format(fromISO(t.scheduledDate), "MMM d, yyyy")}</td>
                <td className="px-5 py-3.5 text-xs text-muted">{t.durationMinutes} min</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted">
                  No tasks match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted">
        <p>
          {sorted.length === 0
            ? "Showing 0 tasks"
            : `Showing ${first + 1}–${first + rows.length} of ${sorted.length} tasks`}
        </p>
        <div className="flex items-center gap-1">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === current ? "page" : undefined}
              className={`h-7 min-w-7 cursor-pointer rounded-md px-2 font-medium ${
                n === current ? "text-brand underline" : "hover:text-brand"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
