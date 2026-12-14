// VIEWMODEL LAYER – sesiune utilizator + RBAC
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "../../domain/models/User";
import { authRepository, type AuthRepository } from "../../infrastructure/api/AuthRepository";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  repository: AuthRepository;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  repository = authRepository,
}: {
  children: ReactNode;
  repository?: AuthRepository; // injectabil => se poate înlocui cu un mock în teste
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    repository
      .getCurrentUser()
      .then((u) => active && setUser(u))
      .catch(() => active && setUser(null))
      .finally(() => active && setLoading(false));

    const unsubscribe = repository.onAuthStateChange((u) => active && setUser(u));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [repository]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      repository,
      signOut: async () => {
        await repository.signOut();
        setUser(null);
      },
    }),
    [user, loading, repository],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
