// VIEW / GUARD – RBAC: shows the content only to signed-in users (and, with adminOnly, to admins).
// The role comes from the user's current profiles row; the database enforces every permission
// with row-level security, the guard only hides screens the user can't use.
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../../viewmodels/context/AuthContext";
import { useTasks } from "../../../viewmodels/context/TaskContext";

export function RoleGuard({ children, redirectTo = "/login" }: { children: ReactNode; redirectTo?: string }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-muted">Loading…</div>;
  if (!user) return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
}

/** Must be used inside <TaskProvider>. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { me } = useTasks();
  return me.isAdmin() ? <>{children}</> : <Navigate to="/" replace />;
}
