import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  /** Dacă e true, afișează butonul "Show"/"Hide" (câmp de parolă). */
  revealable?: boolean;
}

export function TextField({ label, value, onChange, error, hint, revealable, type = "text", ...rest }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const inputType = revealable ? (shown ? "text" : "password") : type;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;

  const trailing: ReactNode = revealable ? (
    <button
      type="button"
      onClick={() => setShown((s) => !s)}
      className="absolute inset-y-0 right-3 cursor-pointer text-xs font-medium text-brand hover:underline"
      aria-label={shown ? "Hide password" : "Show password"}
    >
      {shown ? "Hide" : "Show"}
    </button>
  ) : null;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          {...rest}
          id={id}
          type={inputType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={`h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-ink shadow-xs outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20 ${
            error ? "border-red-400" : "border-line"
          } ${revealable ? "pr-14" : ""}`}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
