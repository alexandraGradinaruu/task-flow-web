// VIEW – Month view
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import type { ScheduledTask } from "../../../domain/models/Task";
import { fromISO, monthGrid } from "../../../domain/services/DateUtils";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { taskHref } from "../tasks/TaskCard";
import { dragKey, readDragKey } from "./drag";

const MAX_CHIPS = 3;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthGrid({
  anchor,
  items,
  onMove,
}: {
  anchor: string;
  items: ScheduledTask[];
  onMove: (key: string, to: string) => void;
}) {
  const navigate = useNavigate();
  const { today, canEdit, doneIds } = useTasks();
  const weeks = monthGrid(anchor);
  const month = anchor.slice(0, 7);

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-7 border-b border-line">
          {WEEKDAYS.map((w) => (
            <p key={w} className="px-3 py-2.5 text-[10px] font-medium uppercase tracking-wide text-muted">
              {w}
            </p>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7">
            {week.map((d) => {
              const entries = items.filter((i) => i.occurrence.date === d);
              const inMonth = d.startsWith(month);
              return (
                <div
                  key={d}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const key = readDragKey(e);
                    if (key) onMove(key, d);
                  }}
                  className={`min-h-28 border-b border-l border-line p-2 first:border-l-0 ${
                    d === today ? "bg-mint/50" : inMonth ? "" : "bg-paper"
                  }`}
                >
                  <p className={`text-xs font-semibold ${d === today ? "text-brand" : inMonth ? "text-ink" : "text-muted/60"}`}>
                    {format(fromISO(d), "d")}
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {entries.slice(0, MAX_CHIPS).map((item) => {
                      const draggable = canEdit(item.task);
                      return (
                        <div
                          key={dragKey(item)}
                          draggable={draggable}
                          onClick={() => navigate(taskHref(item))}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", dragKey(item));
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          title={item.task.title}
                          className={`truncate rounded border-l-2 border-brand bg-mint px-1.5 py-0.5 text-[10px] text-ink ${
                            draggable ? "cursor-grab" : "cursor-pointer"
                          } ${doneIds.has(item.occurrence.statusId) ? "line-through opacity-60" : ""}`}
                        >
                          {item.task.recurrence && "↻ "}
                          {item.task.title}
                        </div>
                      );
                    })}
                    {entries.length > MAX_CHIPS && (
                      <p className="px-1 text-[10px] text-muted">+{entries.length - MAX_CHIPS} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
