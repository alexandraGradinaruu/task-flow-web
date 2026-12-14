// VIEW / GUARD – RBAC: afișează conținutul doar dacă utilizatorul are rolul cerut
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { UserRole } from "../../../domain/models/Enums";
import { useAuth } from "../../../viewmodels/context/AuthContext";

interface Props {
  children: ReactNode;
  /** Dacă lipsește, e suficient să fie autentificat. */
  allow?: UserRole[];
  /** Pentru elemente UI (butoane etc.): ascunde în loc să redirecționeze. */
  fallback?: ReactNode;
  redirectTo?: string;
}

export function RoleGuard({ children, allow, fallback, redirectTo = "/login" }: Props) {
  const { user, loading } = useAuth();

  if (loading) return <div className="p-8 text-sm text-muted">Loading…</div>;
  if (!user) return <Navigate to={redirectTo} replace />;
  if (allow && !allow.includes(user.role)) return <>{fallback ?? <Navigate to="/" replace />}</>;
  return <>{children}</>;
}
