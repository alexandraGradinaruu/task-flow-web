// VIEWMODEL – starea și acțiunile formularului de Login (View-ul doar afișează)
import { useState, type FormEvent } from "react";
import { validateLogin, type FieldErrors } from "../../domain/services/AuthValidator";
import { useAuth } from "../context/AuthContext";

export function useLoginForm(onSuccess: () => void) {
  const { repository } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<FieldErrors<"email" | "password">>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const found = validateLogin({ email, password });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await repository.signIn(email, password, rememberMe);
      onSuccess();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return {
    email, setEmail,
    password, setPassword,
    rememberMe, setRememberMe,
    errors, formError, submitting, submit,
  };
}
