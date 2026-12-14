// Use case: Manage Projects, Team Members, Tasks (doar administratorul)
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { TaskStatusName, UserRole } from "../../domain/models/Enums";
import type { Project } from "../../domain/models/Task";
import { formatMinutes } from "../../domain/services/Formatting";
import { useAuth } from "../../viewmodels/context/AuthContext";
import { useTasks } from "../../viewmodels/context/TaskContext";
import { ChevronDown, PlusIcon } from "../components/common/icons";

const COLORS = ["#68766F", "#B59A6A", "#27634D", "#2F5F8A", "#B3402F", "#7A5C8E"];

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

function ProjectDialog({
  project,
  onClose,
}: {
  project: Project | null; // null = proiect nou
  onClose: () => void;
}) {
  const { createProject, updateProject } = useTasks();
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? COLORS[0]!);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (project) updateProject(project.id, { name: name.trim(), description: description.trim(), color });
      else await createProject({ name: name.trim(), description: description.trim(), color });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the project.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={project ? "Edit project" : "New project"}>
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <form onSubmit={submit} noValidate className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-ink">{project ? "Edit project" : "New project"}</h2>

        <label className="mt-5 block text-xs font-medium text-ink">
          Name *
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-line px-3.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <label className="mt-4 block text-xs font-medium text-ink">
          Description
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full resize-none rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>

        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-ink">Colour</legend>
          <div className="mt-2 flex gap-2.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`h-7 w-7 cursor-pointer rounded-md ${color === c ? "ring-2 ring-brand ring-offset-2" : ""}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mt-4 text-xs text-red-600">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="h-10 cursor-pointer rounded-lg border border-line px-5 text-sm font-medium text-ink hover:bg-paper">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 cursor-pointer rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save project"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AdministrationPage() {
  const { user } = useAuth();
  const { projects, members, tasks, updateProject, setMemberRole } = useTasks();
  // false = dialog închis, null = proiect nou, Project = editare
  const [dialog, setDialog] = useState<Project | null | false>(false);

  const activeCount = projects.filter((p) => !p.archived).length;
  const completed = tasks.filter((t) => t.status === TaskStatusName.COMPLETED).length;
  const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-ink">Administration</h1>
          <p className="mt-2 text-sm text-muted">Manage your projects, people, and team workload.</p>
        </div>
        <button
          type="button"
          onClick={() => setDialog(null)}
          className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand/90"
        >
          <PlusIcon /> New project
        </button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active projects" value={String(activeCount)} hint="Everything has a home." />
        <StatCard label="Team members" value={String(members.length)} hint="Working better, together." />
        <StatCard
          label="Tasks completed"
          value={`${completed} / ${tasks.length}`}
          hint={`${percent(completed, tasks.length)}% of all team tasks`}
        />
      </div>

      {/* proiecte */}
      <section className="mt-6 rounded-2xl border border-line bg-white p-6">
        <h2 className="text-base font-semibold text-ink">Projects</h2>
        <p className="mt-1 text-xs text-muted">
          {activeCount} active {activeCount === 1 ? "project" : "projects"}
        </p>

        <ul className="mt-4 divide-y divide-line">
          {projects.map((p) => {
            const own = tasks.filter((t) => t.projectId === p.id);
            const done = own.filter((t) => t.status === TaskStatusName.COMPLETED).length;
            const pct = percent(done, own.length);
            return (
              <li key={p.id} className={`flex flex-wrap items-center gap-x-6 gap-y-2 py-4 ${p.archived ? "opacity-60" : ""}`}>
                <div className="flex min-w-48 flex-1 items-start gap-3">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {p.name} {p.archived && <span className="text-[11px] font-normal text-muted">(archived)</span>}
                    </p>
                    <p className="text-xs text-muted">{p.description}</p>
                  </div>
                </div>
                <span className="w-16 text-xs text-muted">{own.length} tasks</span>
                <div className="flex w-48 items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mint" aria-hidden="true">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-9 text-right text-[11px] text-muted">{pct}%</span>
                </div>
                <div className="flex gap-4 text-xs font-medium">
                  <button type="button" onClick={() => setDialog(p)} className="cursor-pointer text-brand hover:underline">
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => updateProject(p.id, { archived: !p.archived })}
                    className="cursor-pointer text-muted hover:text-ink hover:underline"
                  >
                    {p.archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* membri */}
      <section className="mt-6 rounded-2xl border border-line bg-white p-6">
        <h2 className="text-base font-semibold text-ink">Team members</h2>
        <p className="mt-1 text-xs text-muted">
          Manage roles and see assigned workload. New members join by signing up.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="bg-mint/70 text-xs text-muted">
                {["Name", "Role", "Remaining workload"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const remaining = tasks
                  .filter((t) => t.status !== TaskStatusName.COMPLETED && t.assigneeIds.includes(m.id))
                  .reduce((sum, t) => sum + t.durationMinutes, 0);
                const isSelf = m.id === user?.userId;
                return (
                  <tr key={m.id} className="border-t border-line">
                    <td className="px-4 py-3.5">
                      <p className="text-[13px] font-medium text-ink">{m.fullName}</p>
                      <p className="text-[11px] text-muted">{m.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="relative inline-block">
                        <select
                          aria-label={`Role of ${m.fullName}`}
                          value={m.role}
                          disabled={isSelf}
                          title={isSelf ? "You cannot change your own role" : undefined}
                          onChange={(e) => setMemberRole(m.id, e.target.value as UserRole)}
                          className={`h-9 appearance-none rounded-md pl-3 pr-8 text-xs outline-none ${
                            m.role === UserRole.ADMINISTRATOR ? "bg-mint font-medium text-brand" : "bg-paper text-muted"
                          } ${isSelf ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                        >
                          <option value={UserRole.TEAM_MEMBER}>Team member</option>
                          <option value={UserRole.ADMINISTRATOR}>Administrator</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">{formatMinutes(remaining)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mint px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-brand">Manage work across the team</p>
          <p className="text-xs text-muted">As an administrator, you can view, reassign, and update any task.</p>
        </div>
        <Link to="/backlog" className="text-xs font-semibold text-brand hover:underline">
          Open all tasks →
        </Link>
      </section>

      {dialog !== false && <ProjectDialog project={dialog} onClose={() => setDialog(false)} />}
    </div>
  );
}
