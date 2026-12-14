// INFRASTRUCTURE – Repository pattern: the only access point to Supabase Auth.
// ViewModels depend on the AuthRepository interface (Dependency Inversion), not on Supabase.
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { createUser, type User } from "../../domain/models/User";
import { supabase } from "./supabaseClient";
import { setRememberMe } from "../storage/localStorageAdapter";

export class AuthError extends Error {}

/** Shown when a removed member (profiles.is_active = false) signs in. */
export const REMOVED_MEMBER_MESSAGE = "This account was removed from the team. Ask an admin to restore it.";

export interface SignUpResult {
  user: User | null;
  /** true when the Supabase project requires email confirmation before sign-in */
  needsEmailConfirmation: boolean;
}

export interface AuthRepository {
  signIn(email: string, password: string, rememberMe: boolean): Promise<User>;
  signUp(fullName: string, email: string, password: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  onAuthStateChange(cb: (user: User | null) => void): () => void;
}

/** Friendlier messages instead of raw Supabase errors. */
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

interface ProfileRow {
  full_name: string;
  role: string;
  is_active: boolean;
}

export class SupabaseAuthRepository implements AuthRepository {
  async signIn(email: string, password: string, rememberMe: boolean): Promise<User> {
    setRememberMe(rememberMe); // must be set BEFORE the session is stored
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) throw new AuthError(friendly(error?.message ?? "Login failed."));

    // Check the member is still on the team; the database already hides all team data from
    // removed members, this only explains why.
    const profile = await this.readProfile(data.user.id);
    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      throw new AuthError(REMOVED_MEMBER_MESSAGE);
    }
    return this.toDomainUser(data.user.id, data.user.email ?? email, profile, data.user.user_metadata);
  }

  async signUp(fullName: string, email: string, password: string): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // a database trigger (handle_new_user) creates the profiles row from full_name
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) throw new AuthError(friendly(error.message));
    // With email confirmation on, an already registered email comes back with no identities.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new AuthError("An account with this email already exists.");
    }
    if (!data.session || !data.user) return { user: null, needsEmailConfirmation: true };
    const profile = await this.readProfile(data.user.id);
    const user = this.toDomainUser(data.user.id, email, profile, { full_name: fullName.trim() });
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
    const { data } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      // setTimeout: avoid calling Supabase inside the callback (deadlock risk in supabase-js)
      setTimeout(() => {
        this.fromSession(session).then(cb).catch(() => cb(null));
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }

  private async fromSession(session: Session | null): Promise<User | null> {
    if (!session) return null;
    const u = session.user;
    const profile = await this.readProfile(u.id);
    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      return null;
    }
    return this.toDomainUser(u.id, u.email ?? "", profile, u.user_metadata);
  }

  private async readProfile(id: string): Promise<ProfileRow | null> {
    const { data } = await supabase
      .from("profiles")
      .select("full_name, role, is_active")
      .eq("id", id)
      .maybeSingle();
    return (data as ProfileRow | null) ?? null;
  }

  /** The role is read from public.profiles, never from the auth session. */
  private toDomainUser(
    id: string,
    email: string,
    profile: ProfileRow | null,
    metadata: Record<string, unknown> | undefined,
  ): User {
    const fullName =
      profile?.full_name ?? (metadata?.full_name as string | undefined) ?? email.split("@")[0] ?? "User";
    return createUser({ userId: id, fullName, email, role: profile?.role ?? "member" });
  }
}

export const authRepository: AuthRepository = new SupabaseAuthRepository();
