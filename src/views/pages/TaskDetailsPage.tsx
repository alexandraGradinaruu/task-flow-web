// Use case-uri: Update Task Status, Add/Complete Subtasks, Add Notes/Comments, Track/Reschedule Tasks
import { useState, type FormEvent, type ReactNode } from "react";
import { format } from "date-fns";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PriorityLevel, RecurrenceFrequency, TaskStatusName } from "../../domain/models/Enums";
import { STATUS_ORDER, TASK_TYPES, type TaskType } from "../../domain/models/Task";
import { priorityLabel, recurrenceLabel } from "../../domain/services/Formatting";
import { fromISO } from "../../domain/services/DateUtils";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useTaskNotes } from "../../viewmodels/hooks/useTaskNotes";
import { CheckIcon, ChevronDown, CloseIcon } from "../components/common/icons";

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];
const FIELD =
  "h-9 w-full rounded-md border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:border-transparent disabled:bg-transparent disabled:px-0";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
      <span className="shrink-0 text-xs text-muted">{label}</span>
      <div className="w-44 text-right text-xs font-medium text-ink">{children}</div>
    </div>
  );
}

function SelectBox({
  value,
  onChange,
  disabled,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${FIELD} ${disabled ? "appearance-none text-right" : "cursor-pointer appearance-none pr-7"}`}
      >
        {children}
      </select>
      {!disabled && (
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted" />
      )}
    </div>
  );
}

export default function TaskDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const {
    tasks, projects, activeProjects, memberName, memberFullName, canEdit, canDelete,
    updateTask, addSubtask, toggleSubtask, removeSubtask, removeTask,
  } = useTasks();

  const task = tasks.find((t) => t.id === id);
  const { notes, loading: notesLoading, error: notesError, post } = useTaskNotes(id);
  const [subtaskDraft, setSubtaskDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!task) {
    return (
      <div className="mx-auto max-w-[1180px]">
        <h1 className="text-[32px] font-semibold tracking-tight text-ink">Task not found</h1>
        <p className="mt-2 text-sm text-muted">It may have been deleted.</p>
        <Link to="/board" className="mt-6 inline-block text-sm font-medium text-brand hover:underline">
          Back to the Daily board
        </Link>
      </div>
    );
  }

  const editable = canEdit(task);
  const project = projects.find((p) => p.id === task.projectId);
  const doneCount = task.subtasks.filter((s) => s.done).length;
  const isCompleted = task.status === TaskStatusName.COMPLETED;
  // proiectul curent al taskului apare în listă chiar dacă a fost arhivat între timp
  const projectOptions = project && project.archived ? [...activeProjects, project] : activeProjects;

  async function submitSubtask(e: FormEvent) {
    e.preventDefault();
    const title = subtaskDraft.trim();
    if (!title || !task) return;
    setActionError(null);
    try {
      await addSubtask(task.id, title);
      setSubtaskDraft("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not add the subtask.");
    }
  }

  async function submitNote(e: FormEvent) {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    setBusy(true);
    if (await post(noteDraft)) setNoteDraft("");
    setBusy(false);
  }

  async function handleDelete() {
    if (!task || !window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await removeTask(task.id);
      navigate("/board", { replace: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete the task.");
    }
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Task details</h1>
          <p className="mt-2 text-xs text-muted">
            <Link to="/board" className="hover:text-brand hover:underline">Daily board</Link>
            <span className="mx-1.5">/</span>
            {task.code}
          </p>
        </div>
        {editable && (
          <button
            type="button"
            onClick={() =>
              updateTask(task.id, {
                status: isCompleted ? TaskStatusName.TODO : TaskStatusName.COMPLETED,
              })
            }
            className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
          >
            {!isCompleted && <CheckIcon />}
            {isCompleted ? "Reopen task" : "Mark complete"}
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* titlu, descriere, subtaskuri */}
          <section className="rounded-2xl border border-line bg-white p-6">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              {task.code} / {project?.name}
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-ink">{task.title}</h2>
            {task.description && (
              <p className="mt-3 text-sm leading-relaxed text-muted">{task.description}</p>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
              <h3 className="text-base font-semibold text-ink">Subtasks</h3>
              <span className="text-xs text-muted">
                {doneCount} of {task.subtasks.length} completed
              </span>
            </div>

            <ul className="mt-4 space-y-3">
              {task.subtasks.map((s) => (
                <li key={s.id} className="flex items-center gap-3 text-sm">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={s.done}
                    aria-label={`${s.done ? "Mark as not done" : "Mark as done"}: ${s.title}`}
                    disabled={!editable}
                    onClick={() => toggleSubtask(task.id, s.id)}
                    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                      s.done ? "border-brand bg-brand text-white" : "border-line bg-white"
                    } ${editable ? "cursor-pointer" : "cursor-default"}`}
                  >
                    {s.done && <CheckIcon className="text-[11px]" />}
                  </button>
                  <span className={`flex-1 ${s.done ? "text-muted line-through" : "text-ink"}`}>{s.title}</span>
                  {editable && (
                    <button
                      type="button"
                      aria-label={`Remove ${s.title}`}
                      onClick={() => removeSubtask(task.id, s.id)}
                      className="cursor-pointer text-muted hover:text-ink"
                    >
                      <CloseIcon />
                    </button>
                  )}
                </li>
              ))}
              {task.subtasks.length === 0 && <li className="text-xs text-muted">No subtasks yet.</li>}
            </ul>

            {editable && (
              <form onSubmit={submitSubtask} className="mt-4 flex gap-2">
                <input
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  placeholder="Add a subtask"
                  aria-label="New subtask"
                  className={FIELD}
                />
                <button type="submit" className="shrink-0 cursor-pointer text-xs font-medium text-brand hover:underline">
                  + Add subtask
                </button>
              </form>
            )}
          </section>

          {/* note */}
          <section className="rounded-2xl border border-line bg-white p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-ink">Notes</h3>
              <span className="text-xs text-muted">
                {notes.length} {notes.length === 1 ? "note" : "notes"}
              </span>
            </div>

            <ul className="mt-4 space-y-4">
              {notes.map((n) => (
                <li key={n.id} className="border-b border-line pb-4 last:border-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">{memberFullName(n.authorId)}</span>
                    <span className="text-muted">{format(new Date(n.createdAt), "MMM d, HH:mm")}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted">{n.body}</p>
                </li>
              ))}
              {!notesLoading && notes.length === 0 && <li className="text-xs text-muted">No notes yet.</li>}
            </ul>

            <form onSubmit={submitNote} className="mt-4">
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                rows={3}
                aria-label="New note"
                placeholder="Add a note for your team..."
                className="w-full resize-none rounded-lg border border-line p-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              {notesError && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                  {notesError}
                </p>
              )}
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={busy || !noteDraft.trim()}
                  className="h-10 cursor-pointer rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Post note
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* detalii */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white px-6 py-5">
            <h3 className="mb-1 text-base font-semibold text-ink">Details</h3>
            {!editable && (
              <p className="mb-2 text-[11px] text-muted">
                Only the assignees or an administrator can change this task.
              </p>
            )}

            <Row label="Status">
              <SelectBox value={task.status} disabled={!editable} onChange={(v) => updateTask(task.id, { status: v as TaskStatusName })}>
                {STATUS_ORDER.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Priority">
              <SelectBox value={task.priority} disabled={!editable} onChange={(v) => updateTask(task.id, { priority: v as PriorityLevel })}>
                {Object.values(PriorityLevel).map((p) => (
                  <option key={p} value={p}>{priorityLabel(p)}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Task type">
              <SelectBox value={task.type} disabled={!editable} onChange={(v) => updateTask(task.id, { type: v as TaskType })}>
                {TASK_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Project">
              <SelectBox value={task.projectId} disabled={!editable} onChange={(v) => updateTask(task.id, { projectId: v })}>
                {projectOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Assignees">{task.assigneeIds.map(memberName).join(" + ") || "—"}</Row>
            <Row label="Scheduled">
              {editable ? (
                <input
                  type="date"
                  value={task.scheduledDate}
                  onChange={(e) => e.target.value && updateTask(task.id, { scheduledDate: e.target.value })}
                  className={FIELD}
                />
              ) : (
                format(fromISO(task.scheduledDate), "MMM d, yyyy")
              )}
            </Row>
            <Row label="Start time">
              {editable ? (
                <input
                  type="time"
                  value={task.startTime}
                  onChange={(e) => e.target.value && updateTask(task.id, { startTime: e.target.value })}
                  className={FIELD}
                />
              ) : (
                task.startTime
              )}
            </Row>
            <Row label="Duration">
              <SelectBox
                value={String(task.durationMinutes)}
                disabled={!editable}
                onChange={(v) => updateTask(task.id, { durationMinutes: Number(v) })}
              >
                {(DURATIONS.includes(task.durationMinutes) ? DURATIONS : [...DURATIONS, task.durationMinutes]).map((d) => (
                  <option key={d} value={d}>{d} minutes</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Repeat">
              <SelectBox
                value={task.recurrence ?? ""}
                disabled={!editable}
                onChange={(v) => updateTask(task.id, { recurrence: v === "" ? null : (v as RecurrenceFrequency) })}
              >
                <option value="">{recurrenceLabel(null)}</option>
                <option value={RecurrenceFrequency.DAILY}>{recurrenceLabel(RecurrenceFrequency.DAILY)}</option>
                <option value={RecurrenceFrequency.WEEKLY}>{recurrenceLabel(RecurrenceFrequency.WEEKLY)}</option>
              </SelectBox>
            </Row>
          </section>

          <section className="rounded-2xl bg-mint px-6 py-5">
            <p className="text-sm font-semibold text-brand">One task. A clear next step.</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Update the status as work moves forward. Your board stays in sync.
            </p>
          </section>

          {canDelete(task) && (
            <div className="text-right">
              <button
                type="button"
                onClick={handleDelete}
                className="cursor-pointer text-xs font-medium text-rose-ink hover:underline"
              >
                Delete task
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
