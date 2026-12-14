// VIEWMODEL – starea și acțiunile formularului de Sign up
import { useState, type FormEvent } from "react";
import { validateSignup, type FieldErrors } from "../../domain/services/AuthValidator";
import { useAuth } from "../context/AuthContext";

export function useSignupForm(onSuccess: () => void) {
  const { repository } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"fullName" | "email" | "password">>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setInfo(null);
    const found = validateSignup({ fullName, email, password });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await repository.signUp(fullName, email, password);
      if (result.needsEmailConfirmation) {
        setInfo("Account created! Check your email to confirm your address, then log in.");
      } else {
        onSuccess();
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return {
    fullName, setFullName,
    email, setEmail,
    password, setPassword,
    errors, formError, info, submitting, submit,
  };
}
