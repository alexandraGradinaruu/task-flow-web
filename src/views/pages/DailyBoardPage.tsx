import { useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { TaskStatusName } from "../../domain/models/Enums";
import { STATUS_ORDER } from "../../domain/models/Task";
import { addDays, fromISO } from "../../domain/services/DateUtils";
import { priorityLabel } from "../../domain/services/Formatting";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { ChevronLeft, ChevronRight, PlusIcon } from "../components/common/icons";
import { FilterBar } from "../components/tasks/FilterBar";
import { TaskCard } from "../components/tasks/TaskCard";

export default function DailyBoardPage() {
  const { visibleTasks, today, moveTask, canEdit, notices, dismissNotices } = useTasks();
  const [day, setDay] = useState(today);

  const dayTasks = useMemo(
    () =>
      visibleTasks
        .filter((t) => t.scheduledDate === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [visibleTasks, day],
  );
  const completedCount = dayTasks.filter((t) => t.status === TaskStatusName.COMPLETED).length;

  function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;
    if (!destination || destination.droppableId === source.droppableId) return;
    moveTask(draggableId, destination.droppableId as TaskStatusName);
  }

  const notice = notices[0];

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Daily board</h1>
          <p className="mt-2 text-sm text-muted">A clear view of what needs your attention today.</p>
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
        <div>
          <h2 className="text-lg font-semibold text-ink">{format(fromISO(day), "EEEE, MMMM d")}</h2>
          <p className="mt-1 text-xs text-muted">
            {dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"} {day === today ? "today" : "on this day"} ·{" "}
            {completedCount} completed
          </p>
        </div>
        <div className="flex items-center rounded-lg bg-white text-xs text-ink shadow-xs">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setDay(addDays(day, -1))}
            className="cursor-pointer px-4 py-3 text-muted hover:text-brand"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            onClick={() => setDay(today)}
            className="min-w-24 cursor-pointer px-3 py-3 font-medium hover:text-brand"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => setDay(addDays(day, 1))}
            className="cursor-pointer px-4 py-3 text-muted hover:text-brand"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-amber-soft px-5 py-3.5 text-sm text-amber-ink"
        >
          <p>
            {notices.length === 1
              ? `One task moved to today. Its priority changed from ${priorityLabel(notice.from)} to ${priorityLabel(notice.to)}.`
              : `${notices.length} tasks moved to today. Their priority was raised one level.`}
          </p>
          <button
            type="button"
            onClick={dismissNotices}
            className="shrink-0 cursor-pointer text-xs font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {STATUS_ORDER.map((status) => {
            const items = dayTasks.filter((t) => t.status === status);
            return (
              <section key={status} aria-label={status} className="rounded-2xl bg-mint/70 p-3.5">
                <header className="flex items-center justify-between px-1 pb-3 pt-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-sm font-semibold text-ink">{status}</h3>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-ink">
                      {items.length}
                    </span>
                  </div>
                  <Link to="/tasks/new" aria-label={`Add task to ${status}`} className="text-muted hover:text-brand">
                    <PlusIcon />
                  </Link>
                </header>

                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`min-h-28 space-y-3 rounded-xl transition ${
                        snapshot.isDraggingOver ? "bg-mint ring-2 ring-brand/20" : ""
                      }`}
                    >
                      {items.map((task, index) => (
                        <Draggable
                          key={task.id}
                          draggableId={task.id}
                          index={index}
                          isDragDisabled={!canEdit(task)}
                        >
                          {(drag, dragSnapshot) => (
                            <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}>
                              <TaskCard task={task} dragging={dragSnapshot.isDragging} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {items.length === 0 && !snapshot.isDraggingOver && (
                        <p className="px-2 py-6 text-center text-xs text-muted">Nothing here yet.</p>
                      )}
                    </div>
                  )}
                </Droppable>
              </section>
            );
          })}
        </div>
      </DragDropContext>

      <p className="mt-6 text-xs text-muted">Drag tasks between columns to update their status.</p>
    </div>
  );
}
