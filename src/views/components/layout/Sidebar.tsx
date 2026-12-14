import type { ComponentType, SVGProps } from "react";
import { Link, useLocation } from "react-router-dom";
import { UserRole } from "../../../domain/models/Enums";
import { useAuth } from "../../../viewmodels/context/AuthContext";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { BoardIcon, CalendarIcon, ChevronDown, FolderIcon, ListIcon } from "../common/icons";
import { Logo } from "../common/Logo";

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { to: "/board", label: "Daily board", icon: BoardIcon },
  { to: "/backlog", label: "Backlog", icon: ListIcon },
  { to: "/calendar", label: "Calendar", icon: CalendarIcon },
  { to: "/admin", label: "Administration", icon: FolderIcon, adminOnly: true },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  const { activeProjects } = useTasks();
  const { pathname } = useLocation();
  if (!user) return null;

  const visible = NAV.filter((i) => !i.adminOnly || user.canManageTeam());

  return (
    <div className="flex h-full flex-col px-4 py-5">
      <div className="px-2">
        <Logo />
      </div>

      <div className="mt-6 flex items-center justify-between rounded-lg bg-paper px-3 py-2.5">
        <div>
          <p className="text-xs font-semibold text-ink">Erasmus workspace</p>
          <p className="text-[11px] text-muted">Team workspace</p>
        </div>
        <ChevronDown className="text-muted" />
      </div>

      <p className="mt-7 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Workspace</p>
      <nav className="mt-2 space-y-1" aria-label="Main">
        {visible.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to === "/backlog" && pathname.startsWith("/tasks"));
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active ? "bg-mint font-medium text-brand" : "text-muted hover:bg-paper hover:text-ink"
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              {label}
            </Link>
          );
        })}
      </nav>

      <p className="mt-7 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Projects</p>
      <ul className="mt-2 space-y-2.5 px-3">
        {activeProjects.map((p) => (
          <li key={p.id} className="flex items-center gap-3 text-sm text-muted">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: p.color }} />
            {p.name}
          </li>
        ))}
      </ul>

      <div className="mt-auto border-t border-line px-2 pt-4">
        <p className="text-sm font-medium text-ink">{user.fullName}</p>
        <p className="text-[11px] text-muted">
          {user.role === UserRole.ADMINISTRATOR ? "Administrator" : "Team member"}
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-3 cursor-pointer text-xs font-medium text-brand hover:underline"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
