# TaskFlow – Web Application

React 18 + TypeScript + TailwindCSS (SPA), MVVM. One of three TaskFlow clients (Flutter mobile,
React web, PyQt desktop) that share **one Supabase backend** and follow the same rules, as set out
in the *TaskFlow shared backend guide*. The Flutter app (`Gonres/TaskFlow`) is the reference
implementation.

## Run

```bash
npm install
cp .env.example .env        # the shared project's URL and publishable key (same as the Flutter supabase.json)
npm run dev
npm test                    # unit tests for the shared business rules (Vitest)
```

`.env` is not committed. Never put the service role key in it.

## Database

This repository has no schema of its own; see [supabase/README.md](supabase/README.md). The shared
project is built only from the SQL migrations in the Flutter repository. Schema changes are agreed
by the team and added there as new migration files.

How the web client uses it:

| Need | How |
| --- | --- |
| Create a task | `rpc create_task` (never insert into `tasks` directly) |
| Change assignees | `rpc set_task_assignees` |
| Status of a task on a day | upsert `task_occurrences` on `(task_id, date)` |
| Move a one-time task | update its single `task_occurrences` row's `date`; recurring tasks are refused |
| Edit a task | update `title, description, priority, estimated_minutes, type_id, project_id` only |
| End-of-day rule | `rpc process_overdue_tasks(today)` when the app opens; the client never escalates |
| Delete a status / remove a member | `rpc delete_status`, `rpc set_member_active` |
| Live updates | Supabase Realtime `postgres_changes` on every table the screen shows |

Recurring days are computed in the client (`Schedule.ts`) and are only written once their status
changes. Row-level security enforces every permission; the UI only hides what the user can't do.

## Structure (MVVM)

```
src/
├── domain/                 MODEL: pure TypeScript, no React / Supabase
│   ├── models/             Enums.ts (DB enum values), Task.ts (shared data model), User.ts (roles + editor rule)
│   └── services/           Schedule (recurs_on, day/range/backlog), StatusOrder, TeamStats (workload, progress),
│                           TaskFilter, Formatting, DateUtils, CalendarLayout, AuthValidator (+ tests)
├── viewmodels/
│   ├── context/            AuthContext.tsx (session), TaskContext.tsx (reference data, filters, permissions, writes)
│   └── hooks/              useLiveQuery (load + realtime), useSchedule (range/backlog/task), useTaskNotes
│                           (subtasks, comments), useLoginForm, useSignupForm
├── views/                  VIEW: presentation only
│   ├── components/         common, auth, layout, tasks, calendar
│   └── pages/              Login, Signup, DailyBoard, Backlog, Calendar, NewTask, TaskDetails, Administration
└── infrastructure/
    ├── api/                supabaseClient.ts, AuthRepository.ts, TaskRepository.ts (interface), SupabaseTaskRepository.ts
    └── storage/            localStorageAdapter.ts ("Remember me")
```

Design tokens (Tailwind `@theme` in `src/index.css`): ink `#1F302B`, brand `#27634D`,
muted `#68766F`, line `#DCE3DD`, mint `#E7F0E8`, paper `#F8FBF7`.
