import { useLocation } from "react-router-dom";
import { shortName } from "../../../domain/services/Formatting";
import { useAuth } from "../../../viewmodels/context/AuthContext";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { ChevronDown, MenuIcon, SearchIcon } from "../common/icons";

const TITLES: Record<string, string> = {
  "/board": "Daily board",
  "/backlog": "Backlog",
  "/calendar": "Calendar",
  "/tasks/new": "New task",
  "/admin": "Administration",
};

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { filters, setFilters } = useTasks();

  return (
    <header className="flex h-[68px] items-center gap-4 border-b border-line bg-white px-5 sm:px-8 lg:px-10">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        className="cursor-pointer text-xl text-ink lg:hidden"
      >
        <MenuIcon />
      </button>

      <p className="hidden text-xs text-muted sm:block">
        Workspace <span className="mx-1">/</span>{" "}
        {TITLES[pathname] ?? (pathname.startsWith("/tasks/") ? "Task details" : "")}
      </p>

      <div className="ml-auto flex items-center gap-6">
        <label className="relative hidden w-72 sm:block">
          <span className="sr-only">Search tasks</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters({ search: e.target.value })}
            placeholder="Search tasks..."
            className="h-10 w-full rounded-lg bg-paper pl-9 pr-3 text-xs text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <div className="flex items-center gap-2 text-xs font-medium text-ink">
          {user ? shortName(user.fullName) : ""}
          <ChevronDown className="text-muted" />
        </div>
      </div>
    </header>
  );
}
