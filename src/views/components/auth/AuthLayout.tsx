import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../common/Logo";

interface Props {
  headline: [string, string];
  topPrompt: string;
  topLinkLabel: string;
  topLinkTo: string;
  children: ReactNode;
}

const FOCUS_ITEMS = [
  { label: "Plan the week", done: true },
  { label: "Move your project forward", done: false },
  { label: "Make room for what's next", done: false },
];

export function AuthLayout({ headline, topPrompt, topLinkLabel, topLinkTo, children }: Props) {
  return (
    <div className="flex min-h-screen">
      {/* Panou stânga (ascuns pe ecrane mici) */}
      <aside className="hidden w-[42%] flex-col justify-between bg-mint px-9 py-8 lg:flex">
        <div>
          <Logo />
          <p className="mt-24 text-[11px] font-semibold uppercase tracking-wide text-brand">
            Less busywork. More progress.
          </p>
          <h1 className="mt-6 text-[40px] font-semibold leading-[1.15] tracking-tight text-ink">
            {headline[0]}
            <br />
            {headline[1]}
          </h1>
          <p className="mt-6 max-w-xs text-base leading-relaxed text-muted">
            One place to plan your work, stay in sync, and move the important things forward.
          </p>

          <div className="mt-16 max-w-md rounded-xl bg-paper p-5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">Today's focus</p>
            <p className="mt-2 text-xl font-semibold text-ink">Small steps. Real progress.</p>
            <ul className="mt-5 space-y-4">
              {FOCUS_ITEMS.map((item) => (
                <li key={item.label} className="flex items-center gap-3 text-sm">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      item.done ? "border-brand bg-brand" : "border-line bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {item.done && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span className={item.done ? "text-muted" : "text-ink"}>{item.label}</span>
                  {item.done && <span className="ml-auto pr-3 text-xs font-semibold text-brand">Done</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs font-medium text-brand">Clarity for you. Momentum for your team.</p>
      </aside>

      {/* Panou dreapta */}
      <main className="flex min-h-screen flex-1 flex-col px-6 py-6 sm:px-10">
        <header className="flex items-center justify-between">
          <div className="lg:hidden">
            <Logo />
          </div>
          <p className="ml-auto text-xs text-muted">
            {topPrompt}{" "}
            <Link to={topLinkTo} className="ml-1 font-semibold text-brand hover:underline">
              {topLinkLabel}
            </Link>
          </p>
        </header>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>

        <footer className="mx-auto flex w-full max-w-[400px] items-center justify-between text-xs text-muted">
          <span>© 2026 TaskFlow</span>
          <span>
            <a href="#" className="hover:underline">Privacy</a>
            <span className="mx-2">·</span>
            <a href="#" className="hover:underline">Terms</a>
          </span>
        </footer>
      </main>
    </div>
  );
}
