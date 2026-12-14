import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PriorityLevel, RecurrenceFrequency } from "../../domain/models/Enums";
import { TASK_TYPES, TaskType } from "../../domain/models/Task";
import { priorityLabel } from "../../domain/services/Formatting";
import { useAuth } from "../../viewmodels/context/AuthContext";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { ChevronDown, CloseIcon } from "../components/common/icons";

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];
const INPUT =
  "h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20";

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-ink">{label}</span>
        {children}
      </label>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} cursor-pointer appearance-none pr-9`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  );
}

export default function NewTaskPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeProjects: projects, members, today, addTask } = useTasks();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<TaskType>(TaskType.PLANNING);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [priority, setPriority] = useState<PriorityLevel>(PriorityLevel.MEDIUM);
  const [duration, setDuration] = useState(60);
  const [assigneeIds, setAssigneeIds] = useState<string[]>(user ? [user.userId] : []);
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("09:00");
  const [recurrence, setRecurrence] = useState<"" | RecurrenceFrequency>("");
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [draftSubtask, setDraftSubtask] = useState("");
  const [errors, setErrors] = useState<{ title?: string; assignees?: string; date?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function toggleAssignee(id: string) {
    setAssigneeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function addSubtask() {
    const v = draftSubtask.trim();
    if (!v) return;
    setSubtasks((s) => [...s, v]);
    setDraftSubtask("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaveError(null);
    const found: typeof errors = {};
    if (!title.trim()) found.title = "Task title is required.";
    if (assigneeIds.length === 0) found.assignees = "Assign at least one team member.";
    if (!date) found.date = "Choose a scheduled date.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await addTask({
        title: title.trim(),
        description: description.trim(),
        type,
        projectId,
        priority,
        assigneeIds,
        scheduledDate: date,
        startTime,
        durationMinutes: duration,
        recurrence: recurrence === "" ? null : recurrence,
        subtasks,
      });
      navigate("/backlog");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not create the task.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-[1180px]">
      <h1 className="text-[32px] font-semibold tracking-tight text-ink">New task</h1>
      <p className="mt-2 text-sm text-muted">Capture the details. Keep the next step clear.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-base font-semibold text-ink">Task information</h2>
          <p className="mt-1 text-xs text-muted">The essentials, all in one place.</p>

          <div className="mt-6 space-y-5">
            <Field label="Task title *" error={errors.title}>
              <input
                className={INPUT}
                placeholder="Prepare sprint review"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>

            <Field label="Description">
              <textarea
                rows={3}
                className={`${INPUT} h-auto resize-none py-3`}
                placeholder="Summarize this sprint's progress and prepare a short demo for the team."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Task type *">
                <Select value={type} onChange={(v) => setType(v as TaskType)}>
                  {TASK_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Project">
                <Select value={projectId} onChange={setProjectId}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-ink">Priority</span>
                <div role="radiogroup" aria-label="Priority" className="flex rounded-lg bg-mint/70 p-1">
                  {Object.values(PriorityLevel).map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={priority === p}
                      onClick={() => setPriority(p)}
                      className={`h-9 flex-1 cursor-pointer rounded-md text-xs transition ${
                        priority === p ? "bg-white font-semibold text-ink shadow-xs" : "text-muted hover:text-ink"
                      }`}
                    >
                      {priorityLabel(p)}
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Estimated duration">
                <Select value={String(duration)} onChange={(v) => setDuration(Number(v))}>
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} minutes
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-ink">Assigned team members *</span>
              <div className="flex flex-wrap gap-2 rounded-lg border border-line p-2.5">
                {members.map((m) => {
                  const on = assigneeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleAssignee(m.id)}
                      className={`cursor-pointer rounded-md px-3 py-1.5 text-xs transition ${
                        on ? "bg-mint font-medium text-brand" : "bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {m.name} {on && <span aria-hidden="true">×</span>}
                    </button>
                  );
                })}
              </div>
              {errors.assignees && (
                <p role="alert" className="mt-1.5 text-xs text-red-600">
                  {errors.assignees}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-base font-semibold text-ink">Schedule</h2>
            <div className="mt-5 space-y-5">
              <Field label="Scheduled date *" error={errors.date}>
                <input type="date" className={INPUT} value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Start time">
                <input type="time" className={INPUT} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <Field label="Repeat">
                <Select value={recurrence} onChange={(v) => setRecurrence(v as "" | RecurrenceFrequency)}>
                  <option value="">Does not repeat</option>
                  <option value={RecurrenceFrequency.DAILY}>Daily</option>
                  <option value={RecurrenceFrequency.WEEKLY}>Weekly</option>
                </Select>
              </Field>
              <p className="text-xs leading-relaxed text-muted">
                One-time tasks move to the next day if unfinished at 23:59, with priority raised one level (up to High).
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-base font-semibold text-ink">Subtasks</h2>
            <p className="mt-1 text-xs text-muted">Break it into small, clear steps.</p>
            <ul className="mt-4 space-y-3">
              {subtasks.map((s, i) => (
                <li key={`${s}-${i}`} className="flex items-center gap-3 text-xs text-ink">
                  <span className="h-4 w-4 shrink-0 rounded border border-line" aria-hidden="true" />
                  <span className="flex-1">{s}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${s}`}
                    onClick={() => setSubtasks((list) => list.filter((_, idx) => idx !== i))}
                    className="cursor-pointer text-muted hover:text-ink"
                  >
                    <CloseIcon />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <input
                className={`${INPUT} h-9 text-xs`}
                placeholder="Add a subtask"
                value={draftSubtask}
                onChange={(e) => setDraftSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
              />
              <button
                type="button"
                onClick={addSubtask}
                className="shrink-0 cursor-pointer text-xs font-medium text-brand hover:underline"
              >
                + Add
              </button>
            </div>
          </section>
        </div>
      </div>

      {saveError && (
        <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {saveError}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between">
        <p className="text-xs text-muted">* Required fields</p>
        <div className="flex gap-3">
          <Link
            to="/backlog"
            className="flex h-11 items-center rounded-lg border border-line bg-white px-6 text-sm font-medium text-ink transition hover:bg-paper"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="h-11 cursor-pointer rounded-lg bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Creating…" : "Create task"}
          </button>
        </div>
      </div>
    </form>
  );
}
