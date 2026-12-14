// UC-01/UC-02/UC-03 Create a task – always through the create_task database function.
// Defaults: priority medium, 30 minutes, one-time, on the selected day, no type, no project,
// and the signed-in user as the only assignee.
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PRIORITIES, RECURRENCES, type Priority, type RecurrenceFrequency } from "../../domain/models/Enums";
import { formatMinutes, priorityLabel, recurrenceLabel, shortName } from "../../domain/services/Formatting";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { ChevronDown, CloseIcon } from "../components/common/icons";

export const ESTIMATES = [15, 30, 45, 60, 90, 120, 180, 240, 480];
const INPUT =
  "h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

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

function Select({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${INPUT} cursor-pointer appearance-none pr-9`}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  );
}

export default function NewTaskPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { me, activeProjects, activeMembers, types, today, createTask, repository } = useTasks();
  const selectedDay = params.get("date");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [typeId, setTypeId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [estimate, setEstimate] = useState(30);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([me.userId]);
  const [date, setDate] = useState(selectedDay && ISO_DATE.test(selectedDay) ? selectedDay : today);
  const [startTime, setStartTime] = useState("");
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
    if (assigneeIds.length === 0) found.assignees = "A task needs at least one assignee.";
    if (!ISO_DATE.test(date)) found.date = recurrence ? "Choose the first day." : "Choose a day.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const task = await createTask({
        title: title.trim(),
        description: description.trim(),
        priority,
        estimatedMinutes: estimate,
        typeId: typeId || null,
        projectId: projectId || null,
        recurrence: recurrence || null,
        startDate: date,
        startTime: startTime || null,
        assigneeIds,
      });
      for (const s of subtasks) await repository.addSubtask(task.id, s);
      navigate(`/tasks/${task.id}?date=${date}`);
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
              <input className={INPUT} placeholder="Prepare sprint review" value={title} onChange={(e) => setTitle(e.target.value)} />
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
              <Field label="Task type">
                <Select value={typeId} onChange={setTypeId}>
                  <option value="">No type</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Project">
                <Select value={projectId} onChange={setProjectId}>
                  <option value="">No project</option>
                  {activeProjects.map((p) => (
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
                  {PRIORITIES.map((p) => (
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
              <Field label="Estimated time">
                <Select value={String(estimate)} onChange={(v) => setEstimate(Number(v))}>
                  {ESTIMATES.map((d) => (
                    <option key={d} value={d}>
                      {formatMinutes(d)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-ink">Assignees *</span>
              <div className="flex flex-wrap gap-2 rounded-lg border border-line p-2.5">
                {activeMembers.map((m) => {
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
                      {shortName(m.fullName)} {on && <span aria-hidden="true">×</span>}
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
              <Field label="Repeat">
                <Select value={recurrence} onChange={(v) => setRecurrence(v as "" | RecurrenceFrequency)}>
                  <option value="">{recurrenceLabel(null)}</option>
                  {RECURRENCES.map((r) => (
                    <option key={r} value={r}>
                      {recurrenceLabel(r)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={recurrence ? "First day *" : "Day *"} error={errors.date}>
                <input type="date" className={INPUT} value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Start time (optional)">
                <input type="time" className={INPUT} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <p className="text-xs leading-relaxed text-muted">
                {recurrence
                  ? "Recurring tasks have no end date and can't be moved or changed to one-time later. A missed day stays unfinished."
                  : "An unfinished one-time task moves to the next day, one priority level higher (up to High)."}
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
              <button type="button" onClick={addSubtask} className="shrink-0 cursor-pointer text-xs font-medium text-brand hover:underline">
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
            to="/board"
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
