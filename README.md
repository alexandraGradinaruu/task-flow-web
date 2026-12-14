# TaskFlow – Web Application

React 18 + TypeScript + TailwindCSS (SPA), MVVM, Supabase backend.

## Run

```bash
npm install
cp .env.example .env        # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
npm test                    # unit tests for domain logic (Vitest)
```

Supabase: Project Settings → API → copy *Project URL* and *anon public key*.
Database: run `supabase/migration_taskflow.sql` once in the Supabase SQL Editor (creates profiles, projects,
tasks, task_assignees, subtasks, task_notes, the RLS rules and the auto-reschedule function).
Then make yourself administrator: `update public.profiles set role = 'ADMINISTRATOR' where email = '...';`

## Structure (MVVM, as in the architecture document)

```
src/
├── domain/                 MODEL: pure TypeScript, no React / Supabase
│   ├── models/             Enums.ts, User.ts (User, TeamMember, Administrator, factory), Task.ts
│   └── services/           AuthValidator, TaskFilter, AutoRescheduleService, RecurrenceEngine,
│                           CalendarLayout, DateUtils, Formatting (+ tests)
├── viewmodels/             VIEWMODEL
│   ├── context/            AuthContext.tsx (session + RBAC), TaskContext.tsx (shared task state)
│   └── hooks/              useLoginForm.ts, useSignupForm.ts
├── views/                  VIEW: presentation only
│   ├── components/         common, auth, layout (AppShell, Sidebar, Topbar), tasks, calendar
│   └── pages/              Login, Signup, DailyBoard, Backlog, Calendar, NewTask, Administration (placeholder)
└── infrastructure/         API & persistence
    ├── api/                supabaseClient.ts, AuthRepository.ts, TaskRepository.ts (interface), SupabaseTaskRepository.ts
    └── storage/            localStorageAdapter.ts ("Remember me")
```

Design tokens (Tailwind `@theme` in `src/index.css`): ink `#1F302B`, brand `#27634D`,
muted `#68766F`, line `#DCE3DD`, mint `#E7F0E8`, paper `#F8FBF7`.
