import { useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { addDays, addMonths, fromISO, weekDays } from "../../domain/services/DateUtils";
import { useTasks } from "../../viewmodels/context/TaskContext";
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

export default function CalendarPage() {
  const { today } = useTasks();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);

  function step(dir: 1 | -1) {
    setAnchor((a) => (view === "day" ? addDays(a, dir) : view === "week" ? addDays(a, 7 * dir) : addMonths(a, dir)));
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Calendar</h1>
          <p className="mt-2 text-sm text-muted">Make space for the work that matters.</p>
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

      <div className="mt-5">
        {view === "month" ? (
          <MonthGrid anchor={anchor} />
        ) : (
          <TimeGrid days={view === "day" ? [anchor] : weekDays(anchor)} />
        )}
      </div>

      <div className="mt-4 space-y-1 text-xs text-muted">
        <p>Drag a task to another day to reschedule it.</p>
        <p>
          <RepeatHint /> Recurring tasks appear on every day they repeat.
        </p>
      </div>
    </div>
  );
}

function RepeatHint() {
  return <span aria-hidden="true">↻</span>;
}
