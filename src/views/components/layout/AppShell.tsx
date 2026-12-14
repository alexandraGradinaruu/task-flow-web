import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useTasks } from "../../../viewmodels/context/TaskContext";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { loading, error, setError } = useTasks();

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-line bg-white lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 px-5 py-8 sm:px-8 lg:px-10">
          {error && (
            <div
              role="alert"
              className="mx-auto mb-6 flex max-w-[1180px] items-start justify-between gap-4 rounded-xl bg-rose-soft px-5 py-3.5 text-sm text-rose-ink"
            >
              <p>{error}</p>
              <button type="button" onClick={() => setError(null)} className="shrink-0 cursor-pointer text-xs font-semibold hover:underline">
                Dismiss
              </button>
            </div>
          )}
          {loading ? <p className="text-sm text-muted">Loading…</p> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
