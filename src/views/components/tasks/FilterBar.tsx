import { PriorityLevel } from "../../../domain/models/Enums";
import { TASK_TYPES } from "../../../domain/models/Task";
import { priorityLabel } from "../../../domain/services/Formatting";
import { hasActiveFilters, type TaskFilters } from "../../../domain/services/TaskFilter";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { ChevronDown } from "../common/icons";

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  emptyLabel?: string; // dacă lipsește, nu există opțiunea "toate"
  highlighted?: boolean;
}

function FilterSelect({ label, value, onChange, options, emptyLabel, highlighted }: SelectProps) {
  const active = highlighted || value !== "";
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 cursor-pointer appearance-none rounded-lg border py-0 pl-3.5 pr-9 text-xs outline-none transition focus:ring-2 focus:ring-brand/20 ${
          highlighted
            ? "border-transparent bg-mint font-medium text-brand"
            : active
              ? "border-brand/40 bg-white text-ink"
              : "border-line bg-white text-muted"
        }`}
      >
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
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

export function FilterBar() {
  const { filters, setFilters, resetFilters, members, activeProjects } = useTasks();
  const dirty = hasActiveFilters(filters);

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Task filters">
      <FilterSelect
        label="Scope"
        highlighted
        value={filters.scope}
        onChange={(v) => setFilters({ scope: v as TaskFilters["scope"] })}
        options={[
          { value: "all", label: "All tasks" },
          { value: "mine", label: "My tasks" },
        ]}
      />
      <FilterSelect
        label="Assignee"
        emptyLabel="Assignee"
        value={filters.assigneeId}
        onChange={(v) => setFilters({ assigneeId: v })}
        options={members.map((m) => ({ value: m.id, label: m.name }))}
      />
      <FilterSelect
        label="Project"
        emptyLabel="Project"
        value={filters.projectId}
        onChange={(v) => setFilters({ projectId: v })}
        options={activeProjects.map((p) => ({ value: p.id, label: p.name }))}
      />
      <FilterSelect
        label="Priority"
        emptyLabel="Priority"
        value={filters.priority}
        onChange={(v) => setFilters({ priority: v as TaskFilters["priority"] })}
        options={Object.values(PriorityLevel).map((p) => ({ value: p, label: priorityLabel(p) }))}
      />
      <FilterSelect
        label="Type"
        emptyLabel="Type"
        value={filters.type}
        onChange={(v) => setFilters({ type: v as TaskFilters["type"] })}
        options={TASK_TYPES.map((t) => ({ value: t, label: t }))}
      />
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
