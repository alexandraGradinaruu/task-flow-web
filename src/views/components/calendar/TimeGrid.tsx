// VIEW – hour grid for the Day / Week views. Tasks without a start time are listed above the grid.
import type { DragEvent } from "react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import type { ScheduledTask } from "../../../domain/models/Task";
import { layoutDay } from "../../../domain/services/CalendarLayout";
import { fromISO, minutesToTime, timeToMinutes } from "../../../domain/services/DateUtils";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { taskHref } from "../tasks/TaskCard";
import { CheckIcon, RepeatIcon } from "../common/icons";
import { dragKey, readDragKey } from "./drag";

const START_H = 7;
const END_H = 20;
const HOUR_H = 56;
const PX_PER_MIN = HOUR_H / 60;
const HOURS = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);

export function TimeGrid({
  days,
  items,
  onMove,
}: {
  days: string[];
  items: ScheduledTask[];
  onMove: (key: string, to: string) => void;
}) {
  const navigate = useNavigate();
  const { today, canEdit, doneIds, statuses } = useTasks();

  function eventStyle(item: ScheduledTask): string {
    const { statusId } = item.occurrence;
    if (doneIds.has(statusId)) return "border-brand/50 bg-mint/60 text-muted";
    if (statusId !== statuses[0]?.id) return "border-sky-ink bg-sky-soft text-ink";
    if (item.task.priority === "high") return "border-amber-ink bg-amber-soft text-ink";
    return "border-brand bg-mint text-ink";
  }

  const dropProps = (d: string) => ({
    onDragOver: (ev: DragEvent) => ev.preventDefault(),
    onDrop: (ev: DragEvent) => {
      ev.preventDefault();
      const key = readDragKey(ev);
      if (key) onMove(key, d);
    },
  });

  const dragProps = (item: ScheduledTask) => ({
    draggable: canEdit(item.task),
    onClick: () => navigate(taskHref(item)),
    onDragStart: (ev: DragEvent) => {
      ev.dataTransfer.setData("text/plain", dragKey(item));
      ev.dataTransfer.effectAllowed = "move";
    },
  });

  const untimed = (d: string) => items.filter((i) => i.occurrence.date === d && !i.task.startTime);
  const hasUntimed = days.some((d) => untimed(d).length > 0);

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <div className="grid min-w-[720px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
        {/* header */}
        <div />
        {days.map((d) => {
          const isToday = d === today;
          return (
            <div key={d} className={`border-l border-line px-3 py-3 ${isToday ? "bg-mint/60" : ""}`}>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted">{format(fromISO(d), "EEE")}</p>
              <p className={`mt-1 text-lg font-semibold ${isToday ? "text-brand" : "text-ink"}`}>{format(fromISO(d), "d")}</p>
            </div>
          );
        })}

        {/* tasks without a time of day */}
        {hasUntimed && (
          <>
            <div className="border-t border-line px-1 py-2 text-right text-[10px] text-muted">Any time</div>
            {days.map((d) => (
              <div key={d} {...dropProps(d)} className="space-y-1 border-l border-t border-line p-1.5">
                {untimed(d).map((item) => (
                  <div
                    key={dragKey(item)}
                    {...dragProps(item)}
                    title={item.task.title}
                    className={`flex cursor-pointer items-center gap-1 truncate rounded-md border-l-[3px] px-2 py-1 text-[11px] ${eventStyle(item)}`}
                  >
                    <span className="truncate">{item.task.title}</span>
                    {item.task.recurrence && <RepeatIcon className="shrink-0 text-[10px]" />}
                    {doneIds.has(item.occurrence.statusId) && <CheckIcon className="shrink-0 text-[10px] text-brand" />}
                  </div>
                ))}
              </div>
            ))}
          </>
        )}

        {/* hour labels */}
        <div className="relative border-t border-line" style={{ height: HOURS.length * HOUR_H }}>
          {HOURS.map((h, i) => (
            <span
              key={h}
              className="absolute right-2 -translate-y-1/2 text-[10px] text-muted"
              style={{ top: i * HOUR_H + (i === 0 ? 8 : 0) }}
            >
              {minutesToTime(h * 60)}
            </span>
          ))}
        </div>

        {/* day columns */}
        {days.map((d) => {
          const positioned = layoutDay(
            items.filter((i) => i.occurrence.date === d && i.task.startTime),
            (i) => timeToMinutes(i.task.startTime!),
            (i) => i.task.estimatedMinutes,
            { dayStartMin: START_H * 60, dayEndMin: END_H * 60, pxPerMin: PX_PER_MIN, minHeightPx: 26 },
          );
          return (
            <div
              key={d}
              {...dropProps(d)}
              className={`relative border-l border-t border-line ${d === today ? "bg-mint/40" : ""}`}
              style={{ height: HOURS.length * HOUR_H }}
            >
              {HOURS.map((h, i) => (
                <div key={h} className="absolute inset-x-0 border-t border-line/70" style={{ top: i * HOUR_H }} />
              ))}

              {positioned.map(({ item, top, height, lane, lanes }) => {
                const { task } = item;
                const end = minutesToTime(timeToMinutes(task.startTime!) + task.estimatedMinutes);
                return (
                  <div
                    key={dragKey(item)}
                    {...dragProps(item)}
                    title={`${task.title} · ${task.startTime}–${end}`}
                    className="absolute cursor-pointer px-0.5"
                    style={{ top, height, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
                  >
                    <div className={`flex h-full flex-col overflow-hidden rounded-md border-l-[3px] px-2 py-1 text-[11px] leading-tight ${eventStyle(item)}`}>
                      <p className="flex items-center gap-1 truncate font-medium">
                        <span className="truncate">{task.title}</span>
                        {task.recurrence && <RepeatIcon className="shrink-0 text-[10px]" />}
                        {doneIds.has(item.occurrence.statusId) && <CheckIcon className="shrink-0 text-[10px] text-brand" />}
                      </p>
                      {height >= 44 && (
                        <p className="mt-0.5 text-[10px] text-muted">
                          {task.startTime}–{end}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
