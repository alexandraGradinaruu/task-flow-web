// INFRASTRUCTURE – Repository pattern: singurul punct de acces către Supabase Auth.
// ViewModel-urile depind de interfața AuthRepository (Dependency Inversion), nu de Supabase.
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { createUser, type User } from "../../domain/models/User";
import { UserRole } from "../../domain/models/Enums";
import { supabase } from "./supabaseClient";
import { setRememberMe } from "../storage/localStorageAdapter";

export class AuthError extends Error {}

export interface SignUpResult {
  user: User | null;
  /** true dacă proiectul Supabase cere confirmarea emailului înainte de login */
  needsEmailConfirmation: boolean;
}

export interface AuthRepository {
  signIn(email: string, password: string, rememberMe: boolean): Promise<User>;
  signUp(fullName: string, email: string, password: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  onAuthStateChange(cb: (user: User | null) => void): () => void;
}

/** Mesaje prietenoase în loc de erorile brute din Supabase. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email before logging in.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "An account with this email already exists.";
  if (m.includes("rate limit")) return "Too many attempts. Please try again in a few minutes.";
  if (m.includes("fetch")) return "Network error. Check your connection and try again.";
  return message;
}

export class SupabaseAuthRepository implements AuthRepository {
  async signIn(email: string, password: string, rememberMe: boolean): Promise<User> {
    setRememberMe(rememberMe); // trebuie setat ÎNAINTE ca sesiunea să fie salvată
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) throw new AuthError(friendly(error?.message ?? "Login failed."));
    return this.toDomainUser(data.user.id, data.user.email ?? email, data.user.user_metadata);
  }

  async signUp(fullName: string, email: string, password: string): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // profilul (tabelul public.profiles) este creat de trigger-ul din supabase/schema.sql
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) throw new AuthError(friendly(error.message));
    if (!data.session || !data.user) return { user: null, needsEmailConfirmation: true };
    const user = await this.toDomainUser(data.user.id, email, { full_name: fullName.trim() });
    return { user, needsEmailConfirmation: false };
  }

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) throw new AuthError(friendly(error.message));
  }

  async getCurrentUser(): Promise<User | null> {
    const { data } = await supabase.auth.getSession();
    return this.fromSession(data.session);
  }

  onAuthStateChange(cb: (user: User | null) => void): () => void {
    const { data } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        // setTimeout: evităm apeluri Supabase direct în callback (risc de deadlock în supabase-js)
        setTimeout(() => {
          this.fromSession(session).then(cb).catch(() => cb(null));
        }, 0);
      },
    );
    return () => data.subscription.unsubscribe();
  }

  private async fromSession(session: Session | null): Promise<User | null> {
    if (!session) return null;
    const u = session.user;
    return this.toDomainUser(u.id, u.email ?? "", u.user_metadata);
  }

  /** Citește rolul din public.profiles; dacă lipsește rândul, implicit TEAM_MEMBER. */
  private async toDomainUser(
    id: string,
    email: string,
    metadata: Record<string, unknown> | undefined,
  ): Promise<User> {
    const { data } = await supabase
      .from("profiles")
      .select("full_name, role, department")
      .eq("id", id)
      .maybeSingle();

    const fullName =
      (data?.full_name as string | undefined) ??
      (metadata?.full_name as string | undefined) ??
      email.split("@")[0] ??
      "User";

    return createUser({
      userId: id,
      fullName,
      email,
      role: (data?.role as UserRole | undefined) ?? UserRole.TEAM_MEMBER,
      department: (data?.department as string | undefined) ?? undefined,
    });
  }
}

export const authRepository: AuthRepository = new SupabaseAuthRepository();
