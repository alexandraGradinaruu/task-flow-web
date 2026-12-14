// MODEL LAYER – logică pură de validare (fără React, fără Supabase => ușor de testat)

export const MIN_PASSWORD_LENGTH = 8;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email: string): string | undefined {
  const v = email.trim();
  if (!v) return "Email is required.";
  if (!EMAIL_RE.test(v)) return "Enter a valid email address.";
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  return undefined;
}

export function validateFullName(name: string): string | undefined {
  if (!name.trim()) return "Full name is required.";
  if (name.trim().length < 2) return "Name is too short.";
  return undefined;
}

export interface LoginInput {
  email: string;
  password: string;
}
export interface SignupInput extends LoginInput {
  fullName: string;
}

export function validateLogin(i: LoginInput): FieldErrors<keyof LoginInput> {
  const errors: FieldErrors<keyof LoginInput> = {};
  const e = validateEmail(i.email);
  if (e) errors.email = e;
  // la login nu impunem lungimea minimă, doar că parola nu e goală
  if (!i.password) errors.password = "Password is required.";
  return errors;
}

export function validateSignup(i: SignupInput): FieldErrors<keyof SignupInput> {
  const errors: FieldErrors<keyof SignupInput> = {};
  const n = validateFullName(i.fullName);
  const e = validateEmail(i.email);
  const p = validatePassword(i.password);
  if (n) errors.fullName = n;
  if (e) errors.email = e;
  if (p) errors.password = p;
  return errors;
}
