import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../viewmodels/context/AuthContext";
import { useLoginForm } from "../../viewmodels/hooks/useLoginForm";
import { AuthLayout } from "../components/auth/AuthLayout";
import { Button } from "../components/common/Button";
import { TextField } from "../components/common/TextField";

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const vm = useLoginForm(() => navigate("/", { replace: true }));

  if (!loading && user) return <Navigate to="/" replace />;

  return (
    <AuthLayout
      headline={["Your tasks,", "a little clearer."]}
      topPrompt="New to TaskFlow?"
      topLinkLabel="Sign up"
      topLinkTo="/signup"
    >
      <h2 className="text-[28px] font-semibold tracking-tight text-ink">Welcome back</h2>
      <p className="mt-2 text-sm text-muted">Log in to pick up where you left off.</p>

      <form onSubmit={vm.submit} noValidate className="mt-8 space-y-5">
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
          autoComplete="current-password"
          placeholder="Enter your password"
          value={vm.password}
          onChange={vm.setPassword}
          error={vm.errors.password}
        />

        <div className="flex items-center justify-between text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-muted">
            <input
              type="checkbox"
              checked={vm.rememberMe}
              onChange={(e) => vm.setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-line accent-brand"
            />
            Remember me
          </label>
          <a href="#" className="font-medium text-brand hover:underline">
            Forgot password?
          </a>
        </div>

        {vm.formError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {vm.formError}
          </p>
        )}

        <Button type="submit" loading={vm.submitting}>
          Log in
        </Button>
      </form>

      <p className="mt-8 text-center text-xs text-muted">A simpler way to get things done.</p>
    </AuthLayout>
  );
}
