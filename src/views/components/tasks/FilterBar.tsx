import { PRIORITIES } from "../../../domain/models/Enums";
import { priorityLabel, shortName } from "../../../domain/services/Formatting";
import { hasActiveFilters } from "../../../domain/services/TaskFilter";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { ChevronDown } from "../common/icons";

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  emptyLabel: string;
}

function FilterSelect({ label, value, onChange, options, emptyLabel }: SelectProps) {
  const active = value !== "";
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 cursor-pointer appearance-none rounded-lg border py-0 pl-3.5 pr-9 text-xs outline-none transition focus:ring-2 focus:ring-brand/20 ${
          active ? "border-brand/40 bg-white text-ink" : "border-line bg-white text-muted"
        }`}
      >
        <option value="">{emptyLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted" />
    </div>
  );
}

/** Search and filters (UC-08): same criteria and meaning in every TaskFlow client. */
export function FilterBar() {
  const { filters, setFilters, resetFilters, activeMembers, activeProjects, types, me } = useTasks();
  const dirty = hasActiveFilters(filters);
  const mine = filters.assigneeId === me.userId;

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Task filters">
      <div role="radiogroup" aria-label="Scope" className="flex rounded-lg bg-mint/70 p-1 text-xs">
        {[
          { on: !mine && filters.assigneeId === "", label: "All tasks", value: "" },
          { on: mine, label: "My tasks", value: me.userId },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={o.on}
            onClick={() => setFilters({ assigneeId: o.value })}
            className={`h-8 cursor-pointer rounded-md px-3.5 transition ${
              o.on ? "bg-white font-semibold text-brand shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <FilterSelect
        label="Assigned to"
        emptyLabel="Assignee"
        value={filters.assigneeId}
        onChange={(v) => setFilters({ assigneeId: v })}
        options={activeMembers.map((m) => ({ value: m.id, label: shortName(m.fullName) }))}
      />
      <FilterSelect
        label="Project"
        emptyLabel="Project"
        value={filters.projectId}
        onChange={(v) => setFilters({ projectId: v })}
        options={activeProjects.map((p) => ({ value: p.id, label: p.name }))}
      />
      <FilterSelect
        label="Type"
        emptyLabel="Type"
        value={filters.typeId}
        onChange={(v) => setFilters({ typeId: v })}
        options={types.map((t) => ({ value: t.id, label: t.name }))}
      />
      <div role="group" aria-label="Priorities" className="flex gap-1.5">
        {PRIORITIES.map((p) => {
          const on = filters.priorities.includes(p);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setFilters({
                  priorities: on ? filters.priorities.filter((x) => x !== p) : [...filters.priorities, p],
                })
              }
              className={`h-10 cursor-pointer rounded-lg border px-3 text-xs transition ${
                on ? "border-brand/40 bg-mint font-medium text-brand" : "border-line bg-white text-muted hover:text-ink"
              }`}
            >
              {priorityLabel(p)}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={resetFilters}
        disabled={!dirty}
        className="ml-auto cursor-pointer text-xs text-muted transition hover:text-brand disabled:cursor-default disabled:opacity-50 disabled:hover:text-muted"
      >
        Reset
      </button>
    </div>
  );
}
