// VIEW – grila de ore pentru vizualizarea Day / Week
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { PriorityLevel, TaskStatusName } from "../../../domain/models/Enums";
import { layoutDay } from "../../../domain/services/CalendarLayout";
import { fromISO, minutesToTime, timeToMinutes } from "../../../domain/services/DateUtils";
import { entriesForDay, type CalendarEntry } from "../../../domain/services/RecurrenceEngine";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { CheckIcon, RepeatIcon } from "../common/icons";

const START_H = 8;
const END_H = 18;
const HOUR_H = 56;
const PX_PER_MIN = HOUR_H / 60;
const HOURS = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);

function eventStyle(e: CalendarEntry): string {
  const { status, priority } = e.task;
  if (status === TaskStatusName.COMPLETED) return "border-brand/50 bg-mint/60 text-muted";
  if (status === TaskStatusName.IN_PROGRESS) return "border-sky-ink bg-sky-soft text-ink";
  if (priority === PriorityLevel.HIGH) return "border-amber-ink bg-amber-soft text-ink";
  return "border-brand bg-mint text-ink";
}

export function TimeGrid({ days }: { days: string[] }) {
  const navigate = useNavigate();
  const { visibleTasks, today, canEdit, rescheduleTask } = useTasks();

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <div
        className="grid min-w-[720px]"
        style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {/* antet */}
        <div />
        {days.map((d) => {
          const isToday = d === today;
          return (
            <div
              key={d}
              className={`border-l border-line px-3 py-3 ${isToday ? "bg-mint/60" : ""}`}
            >
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                {format(fromISO(d), "EEE")}
              </p>
              <p className={`mt-1 text-lg font-semibold ${isToday ? "text-brand" : "text-ink"}`}>
                {format(fromISO(d), "d")}
              </p>
            </div>
          );
        })}

        {/* etichete de ore */}
        <div className="relative" style={{ height: HOURS.length * HOUR_H }}>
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

        {/* coloane de zile */}
        {days.map((d) => {
          const positioned = layoutDay(
            entriesForDay(visibleTasks, d),
            (e) => timeToMinutes(e.task.startTime),
            (e) => e.task.durationMinutes,
            {
              dayStartMin: START_H * 60,
              dayEndMin: END_H * 60,
              pxPerMin: PX_PER_MIN,
              minHeightPx: 26,
            },
          );
          return (
            <div
              key={d}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={(ev) => {
                ev.preventDefault();
                const id = ev.dataTransfer.getData("text/plain");
                if (id) rescheduleTask(id, d);
              }}
              className={`relative border-l border-line ${d === today ? "bg-mint/40" : ""}`}
              style={{ height: HOURS.length * HOUR_H }}
            >
              {HOURS.map((h, i) => (
                <div
                  key={h}
                  className="absolute inset-x-0 border-t border-line/70"
                  style={{ top: i * HOUR_H }}
                />
              ))}

              {positioned.map(({ item, top, height, lane, lanes }) => {
                const { task, virtual } = item;
                const draggable = !virtual && canEdit(task);
                return (
                  <div
                    key={`${task.id}-${virtual ? "v" : "r"}`}
                    draggable={draggable}
                    onClick={() => navigate(`/tasks/${task.id}`)}
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData("text/plain", task.id);
                      ev.dataTransfer.effectAllowed = "move";
                    }}
                    title={`${task.title} · ${task.startTime}–${minutesToTime(
                      timeToMinutes(task.startTime) + task.durationMinutes,
                    )}`}
                    className={`absolute cursor-pointer px-0.5 ${draggable ? "cursor-grab" : ""}`}
                    style={{
                      top,
                      height,
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                    }}
                  >
                    <div
                      className={`flex h-full flex-col overflow-hidden rounded-md border-l-[3px] px-2 py-1 text-[11px] leading-tight ${eventStyle(item)}`}
                    >
                      <p className="flex items-center gap-1 truncate font-medium">
                        <span className="truncate">{task.title}</span>
                        {task.recurrence && <RepeatIcon className="shrink-0 text-[10px]" />}
                        {task.status === TaskStatusName.COMPLETED && (
                          <CheckIcon className="shrink-0 text-[10px] text-brand" />
                        )}
                      </p>
                      {height >= 44 && (
                        <p className="mt-0.5 text-[10px] text-muted">
                          {task.startTime}–{minutesToTime(timeToMinutes(task.startTime) + task.durationMinutes)}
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
