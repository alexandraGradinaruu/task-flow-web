import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../viewmodels/context/AuthContext";
import { useSignupForm } from "../../viewmodels/hooks/useSignupForm";
import { AuthLayout } from "../components/auth/AuthLayout";
import { Button } from "../components/common/Button";
import { TextField } from "../components/common/TextField";

export default function SignupPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const vm = useSignupForm(() => navigate("/", { replace: true }));

  if (!loading && user) return <Navigate to="/" replace />;

  return (
    <AuthLayout
      headline={["A little structure.", "A lot more focus."]}
      topPrompt="Already have an account?"
      topLinkLabel="Log in"
      topLinkTo="/login"
    >
      <h2 className="text-[28px] font-semibold tracking-tight text-ink">Create your account</h2>
      <p className="mt-2 text-sm text-muted">Start organizing your day with TaskFlow.</p>

      <form onSubmit={vm.submit} noValidate className="mt-8 space-y-5">
        <TextField
          label="Full name"
          autoComplete="name"
          placeholder="Your full name"
          value={vm.fullName}
          onChange={vm.setFullName}
          error={vm.errors.fullName}
        />
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={vm.email}
          onChange={vm.setEmail}
          error={vm.errors.email}
        />
        <TextField
          label="Password"
          revealable
          autoComplete="new-password"
          placeholder="Create a password"
          hint="Use at least 8 characters."
          value={vm.password}
          onChange={vm.setPassword}
          error={vm.errors.password}
        />

        <p className="text-xs leading-relaxed text-muted">
          By creating an account, you agree to our{" "}
          <a href="#" className="font-medium text-brand hover:underline">
            Terms of service and Privacy policy.
          </a>
        </p>

        {vm.formError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {vm.formError}
          </p>
        )}
        {vm.info && (
          <p role="status" className="rounded-lg bg-mint px-3 py-2 text-xs text-brand">
            {vm.info}
          </p>
        )}

        <Button type="submit" loading={vm.submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
