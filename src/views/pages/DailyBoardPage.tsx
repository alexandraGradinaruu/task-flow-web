// UC-07 Daily Kanban board: one column per status (read from task_statuses), range load for one day.
import { useState, type FormEvent } from "react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { addDays, fromISO } from "../../domain/services/DateUtils";
import { escalationBanner, wasMovedTo } from "../../domain/services/Formatting";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useSchedule } from "../../viewmodels/hooks/useSchedule";
import { ChevronLeft, ChevronRight, PlusIcon } from "../components/common/icons";
import { FilterBar } from "../components/tasks/FilterBar";
import { TaskCard } from "../components/tasks/TaskCard";

function AddStatusColumn() {
  const { addStatus } = useTasks();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addStatus(name);
      setName("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the status.");
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line px-4 text-xs font-medium text-muted hover:border-brand hover:text-brand"
      >
        <PlusIcon /> Add status
      </button>
      {open && <AddStatusForm name={name} setName={setName} error={error} submit={submit} close={() => setOpen(false)} />}
    </div>
  );
}

function AddStatusForm({
  name, setName, error, submit, close,
}: {
  name: string;
  setName: (v: string) => void;
  error: string | null;
  submit: (e: FormEvent) => void;
  close: () => void;
}) {
  return (
    <form onSubmit={submit} className="absolute right-0 top-full z-20 mt-2 w-64 rounded-2xl border border-line bg-white p-3.5 shadow-lg">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. In Review"
        aria-label="New status name"
        className="h-9 w-full rounded-md border border-line bg-white px-2.5 text-xs outline-none focus:border-brand"
      />
      {error && <p role="alert" className="mt-2 text-[11px] text-rose-ink">{error}</p>}
      <div className="mt-3 flex justify-end gap-3 text-xs">
        <button type="button" onClick={close} className="cursor-pointer text-muted hover:text-ink">
          Cancel
        </button>
        <button type="submit" className="cursor-pointer font-semibold text-brand hover:underline">
          Add
        </button>
      </div>
    </form>
  );
}

export default function DailyBoardPage() {
  const { today, statuses, doneIds, canEdit } = useTasks();
  const [day, setDay] = useState(today);
  const { visible, loading, error, changeStatus } = useSchedule(day, day);

  const completedCount = visible.filter((i) => doneIds.has(i.occurrence.statusId)).length;
  const movedCount = visible.filter((i) => wasMovedTo(i.task, day)).length;

  function onDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;
    if (!destination || destination.droppableId === source.droppableId) return;
    const item = visible.find((i) => i.task.id === draggableId);
    if (item) void changeStatus(item, destination.droppableId);
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Daily board</h1>
          <p className="mt-2 text-sm text-muted">A clear view of what needs your attention today.</p>
        </div>
        <Link
          to={`/tasks/new?date=${day}`}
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
            {visible.length} {visible.length === 1 ? "task" : "tasks"} {day === today ? "today" : "on this day"} ·{" "}
            {completedCount} done
          </p>
        </div>
        <div className="flex items-center gap-3">
        <AddStatusColumn />
        <div className="flex items-center rounded-lg bg-white text-xs text-ink shadow-xs">
          <button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className="cursor-pointer px-4 py-3 text-muted hover:text-brand">
            <ChevronLeft />
          </button>
          <button type="button" onClick={() => setDay(today)} className="min-w-24 cursor-pointer px-3 py-3 font-medium hover:text-brand">
            Today
          </button>
          <button type="button" aria-label="Next day" onClick={() => setDay(addDays(day, 1))} className="cursor-pointer px-4 py-3 text-muted hover:text-brand">
            <ChevronRight />
          </button>
        </div>
        </div>
      </div>

      {movedCount > 0 && (
        <div role="status" className="mt-5 flex items-center gap-3 rounded-xl bg-amber-soft px-5 py-3.5 text-sm text-amber-ink">
          <span aria-hidden="true">↑</span>
          <p>{escalationBanner(movedCount)}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-rose-soft px-5 py-3.5 text-sm text-rose-ink">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="mt-5 flex items-stretch gap-5 overflow-x-auto pb-2">
            {statuses.map((status) => {
              const items = visible.filter((i) => i.occurrence.statusId === status.id);
              return (
                <section key={status.id} aria-label={status.name} className="flex min-w-72 flex-1 basis-0 flex-col rounded-2xl bg-mint/70 p-3.5">
                  <header className="flex items-center gap-3 px-1 pb-3 pt-1">
                    <h3 className="text-sm font-semibold text-ink">{status.name}</h3>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-ink">{items.length}</span>
                  </header>

                  <Droppable droppableId={status.id}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`min-h-28 flex-1 space-y-3 rounded-xl transition ${snapshot.isDraggingOver ? "bg-mint ring-2 ring-brand/20" : ""}`}
                      >
                        {items.map((item, index) => (
                          <Draggable key={item.task.id} draggableId={item.task.id} index={index} isDragDisabled={!canEdit(item.task)}>
                            {(drag, dragSnapshot) => (
                              <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}>
                                <TaskCard item={item} dragging={dragSnapshot.isDragging} />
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
      )}

      <p className="mt-6 text-xs text-muted">
        Drag tasks between columns to change their status on this day. A recurring task's status applies to this day only.
      </p>
    </div>
  );
}
