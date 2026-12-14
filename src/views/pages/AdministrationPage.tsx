// UC-10 Administration (admins only): members, roles, remove/restore, workload, projects,
// statuses, task types and team progress this week.
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { UserRole } from "../../domain/models/Enums";
import type { Project, TaskStatus, TaskType } from "../../domain/models/Task";
import { addDays, endOfWeek, startOfWeek } from "../../domain/services/DateUtils";
import { formatProgress, formatWorkload, roleLabel } from "../../domain/services/Formatting";
import { progressOf, workloadByMember } from "../../domain/services/TeamStats";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { useSchedule } from "../../viewmodels/hooks/useSchedule";
import { ChevronDown, PlusIcon } from "../components/common/icons";

const COLORS = ["#667085", "#B59A6A", "#27634D", "#2F5F8A", "#B3402F", "#7A5C8E", "#2B4BEE", "#C9353A"];
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

function Section({ title, hint, action, children }: { title: string; hint: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-2xl border border-line bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs text-muted">{hint}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-xs font-medium text-ink">Colour</legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            aria-pressed={value.toLowerCase() === c.toLowerCase()}
            onClick={() => onChange(c)}
            className={`h-7 w-7 cursor-pointer rounded-md ${value.toLowerCase() === c.toLowerCase() ? "ring-2 ring-brand ring-offset-2" : ""}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Dialog for creating or editing a project or a task type. */
function NameColorDialog({
  title, initialName, initialColor, withDescription, initialDescription = "", onSave, onClose,
}: {
  title: string;
  initialName: string;
  initialColor: string;
  withDescription?: boolean;
  initialDescription?: string;
  onSave: (v: { name: string; description: string; color: string }) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [color, setColor] = useState(initialColor);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required.");
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), description: description.trim(), color });
      onClose();
    } catch (err) {
      const m = messageOf(err);
      setError(m.includes("duplicate key") ? "This name is already used." : m);
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <form onSubmit={submit} noValidate className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <label className="mt-5 block text-xs font-medium text-ink">
          Name *
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-line px-3.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        {withDescription && (
          <label className="mt-4 block text-xs font-medium text-ink">
            Description
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
        )}
        <ColorPicker value={color} onChange={setColor} />
        {error && <p role="alert" className="mt-4 text-xs text-red-600">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="h-10 cursor-pointer rounded-lg border border-line px-5 text-sm font-medium text-ink hover:bg-paper">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="h-10 cursor-pointer rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-60">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

function MembersSection() {
  const { members, me, today, doneIds, setMemberRole, setMemberActive, setError } = useTasks();
  const week = useSchedule(today, addDays(today, 6));
  const workloads = useMemo(() => workloadByMember(week.all, doneIds), [week.all, doneIds]);
  const active = members.filter((m) => m.isActive);
  const removed = members.filter((m) => !m.isActive);

  async function run(action: () => Promise<void>) {
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <Section title="Team members" hint="Roles, workload for the next 7 days, and removing or restoring members. New members join by signing up.">
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="bg-mint/70 text-xs text-muted">
              {["Name", "Role", "Workload", ""].map((h, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-normal">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {active.map((m) => {
              const isSelf = m.id === me.userId;
              return (
                <tr key={m.id} className="border-t border-line">
                  <td className="px-4 py-3.5">
                    <p className="text-[13px] font-medium text-ink">{m.fullName}{isSelf && <span className="text-muted"> (you)</span>}</p>
                    <p className="text-[11px] text-muted">{m.email}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="relative inline-block">
                      <select
                        aria-label={`Role of ${m.fullName}`}
                        value={m.role}
                        disabled={isSelf}
                        title={isSelf ? "You can't change your own role" : undefined}
                        onChange={(e) => void run(() => setMemberRole(m.id, e.target.value as UserRole))}
                        className={`h-9 appearance-none rounded-md pl-3 pr-8 text-xs outline-none ${
                          m.role === "admin" ? "bg-mint font-medium text-brand" : "bg-paper text-muted"
                        } ${isSelf ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                      >
                        <option value="member">{roleLabel("member")}</option>
                        <option value="admin">{roleLabel("admin")}</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">{week.loading ? "…" : formatWorkload(workloads.get(m.id))}</td>
                  <td className="px-4 py-3.5 text-right">
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Remove ${m.fullName} from the team? They lose access and are taken off every task; tasks only they were assigned to go to you.`))
                            void run(() => setMemberActive(m.id, false));
                        }}
                        className="cursor-pointer text-xs font-medium text-rose-ink hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {removed.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-ink">Removed members</h3>
          <ul className="mt-2 divide-y divide-line">
            {removed.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-muted">
                  {m.fullName} <span className="text-[11px]">· {m.email}</span>
                </span>
                <button type="button" onClick={() => void run(() => setMemberActive(m.id, true))} className="cursor-pointer text-xs font-medium text-brand hover:underline">
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

function ProjectsSection() {
  const { projects, createProject, updateProject, setError } = useTasks();
  const [dialog, setDialog] = useState<Project | null | false>(false); // null = new
  const activeCount = projects.filter((p) => !p.isArchived).length;

  return (
    <Section
      title="Projects"
      hint={`${activeCount} active ${activeCount === 1 ? "project" : "projects"}. Archived projects aren't offered for new tasks.`}
      action={
        <button type="button" onClick={() => setDialog(null)} className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
          <PlusIcon /> New project
        </button>
      }
    >
      <ul className="mt-4 divide-y divide-line">
        {projects.map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-x-6 gap-y-2 py-4 ${p.isArchived ? "opacity-60" : ""}`}>
            <div className="flex min-w-48 flex-1 items-start gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
              <div>
                <p className="text-sm font-semibold text-ink">
                  {p.name} {p.isArchived && <span className="text-[11px] font-normal text-muted">(archived)</span>}
                </p>
                {p.description && <p className="text-xs text-muted">{p.description}</p>}
              </div>
            </div>
            <div className="flex gap-4 text-xs font-medium">
              <button type="button" onClick={() => setDialog(p)} className="cursor-pointer text-brand hover:underline">
                Edit
              </button>
              <button
                type="button"
                onClick={() => updateProject(p.id, { isArchived: !p.isArchived }).catch((e) => setError(messageOf(e)))}
                className="cursor-pointer text-muted hover:text-ink hover:underline"
              >
                {p.isArchived ? "Restore" : "Archive"}
              </button>
            </div>
          </li>
        ))}
        {projects.length === 0 && <li className="py-4 text-xs text-muted">No projects yet.</li>}
      </ul>
      {dialog !== false && (
        <NameColorDialog
          title={dialog ? "Edit project" : "New project"}
          initialName={dialog?.name ?? ""}
          initialColor={dialog?.color ?? COLORS[0]!}
          withDescription
          initialDescription={dialog?.description ?? ""}
          onSave={(v) => (dialog ? updateProject(dialog.id, v) : createProject(v))}
          onClose={() => setDialog(false)}
        />
      )}
    </Section>
  );
}

function StatusRow({ status }: { status: TaskStatus }) {
  const { renameStatus, deleteStatus, setError } = useTasks();
  const [name, setName] = useState(status.name);
  const dirty = name.trim() !== status.name;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <input
        aria-label={`Name of status ${status.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="h-9 w-56 rounded-md border border-line px-2.5 text-sm outline-none focus:border-brand"
      />
      <span className="text-[11px] text-muted">
        {status.isDone ? "finished" : "open"}
        {status.isDefault && " · default"}
      </span>
      <div className="ml-auto flex gap-4 text-xs font-medium">
        {dirty && (
          <button
            type="button"
            onClick={() => renameStatus(status.id, name).catch((e) => { setError(messageOf(e)); setName(status.name); })}
            className="cursor-pointer text-brand hover:underline"
          >
            Save
          </button>
        )}
        {!status.isDefault && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete the status "${status.name}"? Its tasks move to the first status.`))
                deleteStatus(status.id).catch((e) => setError(messageOf(e)));
            }}
            className="cursor-pointer text-rose-ink hover:underline"
          >
            Delete
          </button>
        )}
      </div>
    </li>
  );
}

function StatusesSection() {
  const { statuses, addStatus } = useTasks();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addStatus(name);
      setName("");
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <Section title="Statuses" hint="The Kanban columns, in workflow order. The three default statuses can't be deleted.">
      <ul className="mt-4 divide-y divide-line">
        {statuses.map((s) => (
          <StatusRow key={`${s.id}:${s.name}`} status={s} />
        ))}
      </ul>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New status, e.g. In Review"
          aria-label="New status name"
          className="h-9 w-56 rounded-md border border-line px-2.5 text-sm outline-none focus:border-brand"
        />
        <button type="submit" className="cursor-pointer text-xs font-semibold text-brand hover:underline">
          + Add status
        </button>
        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      </form>
    </Section>
  );
}

function TypesSection() {
  const { types, createTaskType, updateTaskType } = useTasks();
  const [dialog, setDialog] = useState<TaskType | null | false>(false);

  return (
    <Section
      title="Task types"
      hint="Kinds of work, such as Feature or Bug."
      action={
        <button type="button" onClick={() => setDialog(null)} className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
          <PlusIcon /> New type
        </button>
      }
    >
      <ul className="mt-4 flex flex-wrap gap-2.5">
        {types.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => setDialog(t)}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:border-brand"
            >
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: t.colorHex }} />
              {t.name}
            </button>
          </li>
        ))}
      </ul>
      {dialog !== false && (
        <NameColorDialog
          title={dialog ? "Edit task type" : "New task type"}
          initialName={dialog?.name ?? ""}
          initialColor={dialog?.colorHex ?? COLORS[0]!}
          onSave={(v) =>
            dialog ? updateTaskType(dialog.id, { name: v.name, colorHex: v.color }) : createTaskType({ name: v.name, colorHex: v.color })
          }
          onClose={() => setDialog(false)}
        />
      )}
    </Section>
  );
}

export default function AdministrationPage() {
  const { today, doneIds, activeMembers, activeProjects } = useTasks();
  const week = useSchedule(startOfWeek(today), endOfWeek(today));
  const progress = useMemo(() => progressOf(week.all, doneIds), [week.all, doneIds]);

  return (
    <div className="mx-auto max-w-[1180px]">
      <h1 className="text-[32px] font-semibold tracking-tight text-ink">Administration</h1>
      <p className="mt-2 text-sm text-muted">Manage your projects, people, statuses and team workload.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Team progress"
          value={progress.total === 0 ? "—" : `${progress.done} / ${progress.total}`}
          hint={week.loading ? "Loading…" : formatProgress(progress)}
        />
        <StatCard label="Team members" value={String(activeMembers.length)} hint="Active members of the team." />
        <StatCard label="Active projects" value={String(activeProjects.length)} hint="Offered for new tasks." />
      </div>

      <MembersSection />
      <ProjectsSection />
      <StatusesSection />
      <TypesSection />
    </div>
  );
}
