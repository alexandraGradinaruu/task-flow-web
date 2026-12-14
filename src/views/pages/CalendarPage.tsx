// UC-07 Calendar: day, week (Monday to Sunday) and month views; drag a one-time task to move it.
import { useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { addDays, addMonths, fromISO, monthGrid, weekDays } from "../../domain/services/DateUtils";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useSchedule } from "../../viewmodels/hooks/useSchedule";
import { MonthGrid } from "../components/calendar/MonthGrid";
import { TimeGrid } from "../components/calendar/TimeGrid";
import { ChevronLeft, ChevronRight, PlusIcon } from "../components/common/icons";
import { FilterBar } from "../components/tasks/FilterBar";

type View = "day" | "week" | "month";
const VIEWS: { id: View; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

function rangeTitle(view: View, anchor: string): string {
  if (view === "day") return format(fromISO(anchor), "EEEE, MMMM d, yyyy");
  if (view === "month") return format(fromISO(anchor), "MMMM yyyy");
  const days = weekDays(anchor);
  const start = fromISO(days[0]!);
  const end = fromISO(days[6]!);
  return format(start, "MMM") === format(end, "MMM")
    ? `${format(start, "MMMM d")}–${format(end, "d, yyyy")}`
    : `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
}

/** The visible days of a view. */
function visibleDays(view: View, anchor: string): string[] {
  if (view === "day") return [anchor];
  if (view === "week") return weekDays(anchor);
  return monthGrid(anchor).flat();
}

export default function CalendarPage() {
  const { today, moveTask, setError } = useTasks();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);
  const days = visibleDays(view, anchor);
  const { visible, error } = useSchedule(days[0]!, days[days.length - 1]!);
  const [notice, setNotice] = useState<string | null>(null);

  function step(dir: 1 | -1) {
    setAnchor((a) => (view === "day" ? addDays(a, dir) : view === "week" ? addDays(a, 7 * dir) : addMonths(a, dir)));
  }

  async function onMove(key: string, to: string) {
    setNotice(null);
    const [taskId, from] = key.split("|");
    const item = visible.find((i) => i.task.id === taskId && i.occurrence.date === from);
    if (!item || from === to) return;
    try {
      await moveTask(item.task, from!, to);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not move the task.";
      if (item.task.recurrence) setNotice(message);
      else setError(message);
    }
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Calendar</h1>
          <p className="mt-2 text-sm text-muted">Make space for the work that matters.</p>
        </div>
        <Link
          to={`/tasks/new?date=${view === "day" ? anchor : today}`}
          className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
        >
          <PlusIcon /> New task
        </Link>
      </div>

      <div className="mt-8">
        <FilterBar />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <h2 className="text-lg font-semibold text-ink">{rangeTitle(view, anchor)}</h2>
          <div className="flex items-center rounded-lg bg-white text-xs shadow-xs">
            <button type="button" aria-label="Previous" onClick={() => step(-1)} className="cursor-pointer px-3.5 py-2.5 text-muted hover:text-brand">
              <ChevronLeft />
            </button>
            <button type="button" onClick={() => setAnchor(today)} className="cursor-pointer px-3 py-2.5 font-medium hover:text-brand">
              Today
            </button>
            <button type="button" aria-label="Next" onClick={() => step(1)} className="cursor-pointer px-3.5 py-2.5 text-muted hover:text-brand">
              <ChevronRight />
            </button>
          </div>
        </div>

        <div role="tablist" aria-label="Calendar view" className="flex rounded-lg bg-mint/70 p-1 text-xs">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setView(v.id)}
              className={`cursor-pointer rounded-md px-5 py-2 transition ${
                view === v.id ? "bg-white font-semibold text-ink shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {(notice || error) && (
        <div role="alert" className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-amber-soft px-5 py-3.5 text-sm text-amber-ink">
          <p>{notice ?? error}</p>
          {notice && (
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 cursor-pointer text-xs font-semibold hover:underline">
              Dismiss
            </button>
          )}
        </div>
      )}

      <div className="mt-5">
        {view === "month" ? (
          <MonthGrid anchor={anchor} items={visible} onMove={onMove} />
        ) : (
          <TimeGrid days={days} items={visible} onMove={onMove} />
        )}
      </div>

      <div className="mt-4 space-y-1 text-xs text-muted">
        <p>Drag a one-time task to another day to move it.</p>
        <p>
          <span aria-hidden="true">↻</span> Recurring tasks appear on every day they repeat and follow their schedule.
        </p>
      </div>
    </div>
  );
}
