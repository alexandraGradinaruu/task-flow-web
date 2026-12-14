// UC-01 edit/delete, UC-02 assignees, UC-04 status on a day, UC-05 subtasks, UC-06 comments,
// UC-07 move a one-time task, UC-09 escalation note.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { format } from "date-fns";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PRIORITIES, type Priority } from "../../domain/models/Enums";
import type { Task } from "../../domain/models/Task";
import { fromISO } from "../../domain/services/DateUtils";
import {
  escalationNote, formatMinutes, priorityLabel, recurrenceLabel, shortName, taskCode, wasMovedTo,
} from "../../domain/services/Formatting";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useTaskDetail } from "../../viewmodels/hooks/useSchedule";
import { useComments, useSubtasks } from "../../viewmodels/hooks/useTaskNotes";
import { CheckIcon, ChevronDown, CloseIcon } from "../components/common/icons";
import { PriorityBadge } from "../components/tasks/Badges";
import { ESTIMATES } from "./NewTaskPage";

const FIELD =
  "h-9 w-full rounded-md border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:border-transparent disabled:bg-transparent disabled:px-0";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
      <span className="shrink-0 text-xs text-muted">{label}</span>
      <div className="w-48 text-right text-xs font-medium text-ink">{children}</div>
    </div>
  );
}

function SelectBox({
  value, onChange, disabled, children, label,
}: { value: string; onChange: (v: string) => void; disabled: boolean; children: ReactNode; label: string }) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${FIELD} ${disabled ? "appearance-none text-right" : "cursor-pointer appearance-none pr-7"}`}
      >
        {children}
      </select>
      {!disabled && <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted" />}
    </div>
  );
}

/** Title and description, editable by the task's editors. */
function TitleEditor({ task, editable, onError }: { task: Task; editable: boolean; onError: (m: string) => void }) {
  const { updateTask } = useTasks();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);

  useEffect(() => {
    if (!editing) {
      setTitle(task.title);
      setDescription(task.description);
    }
  }, [task.title, task.description, editing]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return onError("Task title is required.");
    try {
      await updateTask(task.id, { title: title.trim(), description: description.trim() });
      setEditing(false);
    } catch (err) {
      onError(messageOf(err, "Could not save the task."));
    }
  }

  if (!editing) {
    return (
      <>
        <div className="mt-2 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-semibold text-ink">{task.title}</h2>
          {editable && (
            <button type="button" onClick={() => setEditing(true)} className="mt-1.5 shrink-0 cursor-pointer text-xs font-medium text-brand hover:underline">
              Edit
            </button>
          )}
        </div>
        {task.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted">{task.description}</p>}
      </>
    );
  }
  return (
    <form onSubmit={save} className="mt-3 space-y-3">
      <input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} className={`${FIELD} h-10 text-sm`} />
      <textarea
        aria-label="Description"
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full resize-none rounded-md border border-line p-2.5 text-sm text-ink outline-none focus:border-brand"
      />
      <div className="flex justify-end gap-3 text-xs">
        <button type="button" onClick={() => setEditing(false)} className="cursor-pointer text-muted hover:text-ink">
          Cancel
        </button>
        <button type="submit" className="cursor-pointer rounded-md bg-brand px-4 py-2 font-semibold text-white hover:bg-brand/90">
          Save
        </button>
      </div>
    </form>
  );
}

function Subtasks({ taskId, editable }: { taskId: string; editable: boolean }) {
  const { subtasks, add, toggle, remove } = useSubtasks(taskId);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const doneCount = subtasks.filter((s) => s.isDone).length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setError(null);
    try {
      await add(draft);
      setDraft("");
    } catch (err) {
      setError(messageOf(err, "Could not add the subtask."));
    }
  }

  return (
    <>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
        <h3 className="text-base font-semibold text-ink">Subtasks</h3>
        <span className="text-xs text-muted">
          {doneCount} of {subtasks.length} done
        </span>
      </div>
      <ul className="mt-4 space-y-3">
        {subtasks.map((s) => (
          <li key={s.id} className="flex items-center gap-3 text-sm">
            <button
              type="button"
              role="checkbox"
              aria-checked={s.isDone}
              aria-label={`${s.isDone ? "Mark as not done" : "Mark as done"}: ${s.title}`}
              disabled={!editable}
              onClick={() => void toggle(s)}
              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                s.isDone ? "border-brand bg-brand text-white" : "border-line bg-white"
              } ${editable ? "cursor-pointer" : "cursor-default"}`}
            >
              {s.isDone && <CheckIcon className="text-[11px]" />}
            </button>
            <span className={`flex-1 ${s.isDone ? "text-muted line-through" : "text-ink"}`}>{s.title}</span>
            {editable && (
              <button type="button" aria-label={`Remove ${s.title}`} onClick={() => void remove(s)} className="cursor-pointer text-muted hover:text-ink">
                <CloseIcon />
              </button>
            )}
          </li>
        ))}
        {subtasks.length === 0 && <li className="text-xs text-muted">No subtasks yet.</li>}
      </ul>
      {editable && (
        <form onSubmit={submit} className="mt-4 flex gap-2">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a subtask" aria-label="New subtask" className={FIELD} />
          <button type="submit" className="shrink-0 cursor-pointer text-xs font-medium text-brand hover:underline">
            + Add subtask
          </button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </>
  );
}

function Comments({ taskId }: { taskId: string }) {
  const { me, memberFullName } = useTasks();
  const { comments, loading, post, remove } = useComments(taskId);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await post(draft);
      setDraft("");
    } catch (err) {
      setError(messageOf(err, "Could not post the comment."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-ink">Comments</h3>
        <span className="text-xs text-muted">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>
      </div>

      <ul className="mt-4 space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="border-b border-line pb-4 last:border-0">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-ink">{memberFullName(c.authorId)}</span>
              <span className="ml-auto text-muted">{format(new Date(c.createdAt), "MMM d, HH:mm")}</span>
              {me.canDeleteComment(c.authorId) && (
                <button type="button" onClick={() => void remove(c)} className="cursor-pointer text-muted hover:text-rose-ink" aria-label="Delete comment">
                  <CloseIcon />
                </button>
              )}
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted">{c.text}</p>
          </li>
        ))}
        {!loading && comments.length === 0 && <li className="text-xs text-muted">No comments yet.</li>}
      </ul>

      <form onSubmit={submit} className="mt-4">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          aria-label="New comment"
          placeholder="Add a comment for your team..."
          className="w-full resize-none rounded-lg border border-line p-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="h-10 cursor-pointer rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Post comment
          </button>
        </div>
      </form>
    </section>
  );
}

function Assignees({ task, editable, onError }: { task: Task; editable: boolean; onError: (m: string) => void }) {
  const { activeMembers, memberName, setAssignees } = useTasks();
  if (!editable) return <>{task.assigneeIds.map(memberName).join(" + ") || "—"}</>;

  async function toggle(id: string) {
    const next = task.assigneeIds.includes(id) ? task.assigneeIds.filter((x) => x !== id) : [...task.assigneeIds, id];
    try {
      await setAssignees(task.id, next); // the database refuses an empty list
    } catch (err) {
      onError(messageOf(err, "Could not change the assignees."));
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {activeMembers.map((m) => {
        const on = task.assigneeIds.includes(m.id);
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => void toggle(m.id)}
            className={`cursor-pointer rounded-md px-2 py-1 text-[11px] transition ${
              on ? "bg-mint font-medium text-brand" : "bg-paper font-normal text-muted hover:text-ink"
            }`}
          >
            {shortName(m.fullName)}
          </button>
        );
      })}
    </div>
  );
}

export default function TaskDetailsPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const requested = params.get("date");
  const {
    statuses, doneIds, types, projects, activeProjects, memberFullName, canEdit, canDelete,
    updateTask, deleteTask, moveTask, statusName,
  } = useTasks();
  const { item, loading, error, changeStatus } = useTaskDetail(id, requested && ISO_DATE.test(requested) ? requested : null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <p className="text-sm text-muted">Loading…</p>;
  if (!item) {
    return (
      <div className="mx-auto max-w-[1180px]">
        <h1 className="text-[32px] font-semibold tracking-tight text-ink">Task not found</h1>
        <p className="mt-2 text-sm text-muted">{error ?? "It may have been deleted."}</p>
        <Link to="/board" className="mt-6 inline-block text-sm font-medium text-brand hover:underline">
          Back to the Daily board
        </Link>
      </div>
    );
  }

  const { task, occurrence } = item;
  const editable = canEdit(task);
  const project = projects.find((p) => p.id === task.projectId);
  const isDone = doneIds.has(occurrence.statusId);
  const firstDone = statuses.find((s) => s.isDone);
  const note = escalationNote(task, occurrence.date);
  // the task's current project stays selectable even if it was archived since
  const projectOptions = project && project.isArchived ? [...activeProjects, project] : activeProjects;

  async function run(action: () => Promise<unknown>, fallback: string) {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(messageOf(err, fallback));
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${task.title}"? Its days, subtasks and comments go with it. This cannot be undone.`)) return;
    await run(async () => {
      await deleteTask(task.id);
      navigate("/board", { replace: true });
    }, "Could not delete the task.");
  }

  async function handleMove(to: string) {
    if (!ISO_DATE.test(to)) return;
    await run(async () => {
      await moveTask(task, occurrence.date, to);
      setParams({ date: to }, { replace: true });
    }, "Could not move the task.");
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Task details</h1>
          <p className="mt-2 text-xs text-muted">
            <Link to="/board" className="hover:text-brand hover:underline">Daily board</Link>
            <span className="mx-1.5">/</span>
            {taskCode(task)}
          </p>
        </div>
        {editable && firstDone && statuses[0] && (
          <button
            type="button"
            onClick={() => void changeStatus(item, isDone ? statuses[0]!.id : firstDone.id)}
            className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
          >
            {!isDone && <CheckIcon />}
            {isDone ? `Move back to ${statuses[0].name}` : `Mark ${firstDone.name.toLowerCase()}`}
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              {taskCode(task)}
              {project && ` / ${project.name}`}
            </p>
            <TitleEditor task={task} editable={editable} onError={setActionError} />
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
              <PriorityBadge priority={task.priority} raised={wasMovedTo(task, occurrence.date)} />
              {note && <span className="font-medium text-amber-ink">{note}</span>}
            </div>
            <Subtasks taskId={task.id} editable={editable} />
          </section>

          <Comments taskId={task.id} />
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white px-6 py-5">
            <h3 className="mb-1 text-base font-semibold text-ink">Details</h3>
            {!editable && (
              <p className="mb-2 text-[11px] text-muted">Only its creator, its assignees or an admin can change this task.</p>
            )}

            <Row label={`Status on ${format(fromISO(occurrence.date), "MMM d")}`}>
              <SelectBox label="Status" value={occurrence.statusId} disabled={!editable} onChange={(v) => void changeStatus(item, v)}>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
                {!statuses.some((s) => s.id === occurrence.statusId) && (
                  <option value={occurrence.statusId}>{statusName(occurrence.statusId)}</option>
                )}
              </SelectBox>
            </Row>
            <Row label="Priority">
              <SelectBox label="Priority" value={task.priority} disabled={!editable} onChange={(v) => void run(() => updateTask(task.id, { priority: v as Priority }), "Could not save.")}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{priorityLabel(p)}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Task type">
              <SelectBox label="Task type" value={task.typeId ?? ""} disabled={!editable} onChange={(v) => void run(() => updateTask(task.id, { typeId: v || null }), "Could not save.")}>
                <option value="">No type</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Project">
              <SelectBox label="Project" value={task.projectId ?? ""} disabled={!editable} onChange={(v) => void run(() => updateTask(task.id, { projectId: v || null }), "Could not save.")}>
                <option value="">No project</option>
                {projectOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Estimate">
              <SelectBox
                label="Estimated time"
                value={String(task.estimatedMinutes)}
                disabled={!editable}
                onChange={(v) => void run(() => updateTask(task.id, { estimatedMinutes: Number(v) }), "Could not save.")}
              >
                {(ESTIMATES.includes(task.estimatedMinutes) ? ESTIMATES : [...ESTIMATES, task.estimatedMinutes].sort((a, b) => a - b)).map((d) => (
                  <option key={d} value={d}>{formatMinutes(d)}</option>
                ))}
              </SelectBox>
            </Row>
            <Row label="Assignees">
              <Assignees task={task} editable={editable} onError={setActionError} />
            </Row>
            <Row label={task.recurrence ? "Showing day" : "Day"}>
              {editable && !task.recurrence ? (
                <input type="date" aria-label="Move to day" value={occurrence.date} onChange={(e) => void handleMove(e.target.value)} className={FIELD} />
              ) : (
                format(fromISO(occurrence.date), "MMM d, yyyy")
              )}
            </Row>
            <Row label="Repeat">
              {task.recurrence
                ? `${recurrenceLabel(task.recurrence)} from ${format(fromISO(task.startDate), "MMM d, yyyy")}`
                : recurrenceLabel(null)}
            </Row>
            <Row label="Start time">{task.startTime ?? "—"}</Row>
            <Row label="Created by">{memberFullName(task.createdBy)}</Row>
          </section>

          <section className="rounded-2xl bg-mint px-6 py-5">
            <p className="text-sm font-semibold text-brand">One task. A clear next step.</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {task.recurrence
                ? "The status applies to this day only. Recurring tasks follow their schedule and can't be moved."
                : "Update the status as work moves forward. Every TaskFlow app stays in sync."}
            </p>
          </section>

          {canDelete(task) && (
            <div className="text-right">
              <button type="button" onClick={() => void handleDelete()} className="cursor-pointer text-xs font-medium text-rose-ink hover:underline">
                Delete task
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
