-- =====================================================================
-- TaskFlow – schema completă pentru Supabase (rulează o singură dată în SQL Editor)
-- Poate fi rulată din nou fără probleme (este idempotentă).
-- Ce face:
--   1. Redenumește vechiul tabel `tasks` în `tasks_old` (NU șterge nimic)
--   2. Creează/actualizează: profiles, projects, tasks, task_assignees, subtasks, task_notes
--   3. Activează RLS (Row Level Security) = regulile de acces din diagrama use-case
--   4. Creează funcția reschedule_overdue (Auto Reschedule)
--   5. Adaugă 2 proiecte de start
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Vechiul tabel `tasks` (id int, assignee text) nu se potrivește cu arhitectura.
--    Îl mutăm din drum, ca să nu pierzi datele.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'public' and table_name = 'tasks')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'tasks' and column_name = 'task_number')
  then
    alter table public.tasks rename to tasks_old;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Profiluri (legate de conturile din Supabase Auth)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       text,
  role        text not null default 'TEAM_MEMBER'
              check (role in ('TEAM_MEMBER', 'ADMINISTRATOR')),
  department  text,
  created_at  timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;

-- funcție ajutătoare: utilizatorul curent e administrator?
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'ADMINISTRATOR'
  );
$$;

-- creează automat profilul la înregistrare
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- conturile create înainte de acest script primesc și ele profil
insert into public.profiles (id, full_name, email)
select u.id,
       coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
       u.email
from auth.users u
on conflict (id) do update set email = coalesce(public.profiles.email, excluded.email);

-- ---------------------------------------------------------------------
-- 3. Proiecte, taskuri, asignări, subtaskuri, note
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  description text not null default '',
  color       text not null default '#68766F',
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.tasks (
  id               uuid primary key default gen_random_uuid(),
  task_number      bigint generated always as identity,          -- TF-<număr>
  title            text not null check (length(trim(title)) > 0),
  description      text not null default '',
  type             text not null default 'Planning'
                   check (type in ('Development', 'Planning', 'Design', 'Meeting')),
  project_id       uuid not null references public.projects(id) on delete restrict,
  priority         text not null default 'MEDIUM' check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  status           text not null default 'To Do' check (status in ('To Do', 'In Progress', 'Completed')),
  scheduled_date   date not null default current_date,
  start_time       time not null default '09:00',
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  recurrence       text check (recurrence in ('DAILY', 'WEEKLY')),
  created_by       uuid not null default auth.uid() references auth.users(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists tasks_scheduled_date_idx on public.tasks (scheduled_date);
create index if not exists tasks_project_idx on public.tasks (project_id);

create table if not exists public.task_assignees (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (task_id, user_id)
);
create index if not exists task_assignees_user_idx on public.task_assignees (user_id);

create table if not exists public.subtasks (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks(id) on delete cascade,
  title      text not null check (length(trim(title)) > 0),
  done       boolean not null default false,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists subtasks_task_idx on public.subtasks (task_id);

create table if not exists public.task_notes (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks(id) on delete cascade,
  author_id  uuid not null default auth.uid() references auth.users(id),
  body       text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);
create index if not exists task_notes_task_idx on public.task_notes (task_id);

-- updated_at automat
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. Reguli de acces (RLS) – din diagrama use-case
--    - toți utilizatorii logați văd tot spațiul de lucru
--    - un membru modifică doar taskurile lui (asignat sau creat de el)
--    - administratorul gestionează proiecte, membri și orice task
-- ---------------------------------------------------------------------
create or replace function public.can_edit_task(p_task uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_admin()
      or exists (select 1 from public.task_assignees a where a.task_id = p_task and a.user_id = auth.uid())
      or exists (select 1 from public.tasks t where t.id = p_task and t.created_by = auth.uid());
$$;

alter table public.profiles       enable row level security;
alter table public.projects       enable row level security;
alter table public.tasks          enable row level security;
alter table public.task_assignees enable row level security;
alter table public.subtasks       enable row level security;
alter table public.task_notes     enable row level security;

-- profiles
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_select_all" on public.profiles;
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);
-- un utilizator își poate schimba numele, dar nu rolul; administratorul poate schimba orice
create policy "profiles_update" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (id = auth.uid()
        and role = (select p.role from public.profiles p where p.id = auth.uid()))
  );

-- projects
drop policy if exists "projects_select" on public.projects;
drop policy if exists "projects_admin_write" on public.projects;
create policy "projects_select" on public.projects
  for select to authenticated using (true);
create policy "projects_admin_write" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- tasks
drop policy if exists "tasks_select" on public.tasks;
drop policy if exists "tasks_insert" on public.tasks;
drop policy if exists "tasks_update" on public.tasks;
drop policy if exists "tasks_delete" on public.tasks;
create policy "tasks_select" on public.tasks
  for select to authenticated using (true);
create policy "tasks_insert" on public.tasks
  for insert to authenticated with check (created_by = auth.uid());
create policy "tasks_update" on public.tasks
  for update to authenticated
  using (public.can_edit_task(id)) with check (public.can_edit_task(id));
create policy "tasks_delete" on public.tasks
  for delete to authenticated using (public.is_admin() or created_by = auth.uid());

-- task_assignees (Assign Task to Members)
drop policy if exists "assignees_select" on public.task_assignees;
drop policy if exists "assignees_write" on public.task_assignees;
create policy "assignees_select" on public.task_assignees
  for select to authenticated using (true);
create policy "assignees_write" on public.task_assignees
  for all to authenticated
  using (public.is_admin()
         or exists (select 1 from public.tasks t where t.id = task_id and t.created_by = auth.uid()))
  with check (public.is_admin()
         or exists (select 1 from public.tasks t where t.id = task_id and t.created_by = auth.uid()));

-- subtasks (Add/Complete Subtasks)
drop policy if exists "subtasks_select" on public.subtasks;
drop policy if exists "subtasks_write" on public.subtasks;
create policy "subtasks_select" on public.subtasks
  for select to authenticated using (true);
create policy "subtasks_write" on public.subtasks
  for all to authenticated
  using (public.can_edit_task(task_id)) with check (public.can_edit_task(task_id));

-- task_notes (Add Notes/Comments): oricine poate comenta, își poate șterge propriile note
drop policy if exists "notes_select" on public.task_notes;
drop policy if exists "notes_insert" on public.task_notes;
drop policy if exists "notes_delete" on public.task_notes;
create policy "notes_select" on public.task_notes
  for select to authenticated using (true);
create policy "notes_insert" on public.task_notes
  for insert to authenticated with check (author_id = auth.uid());
create policy "notes_delete" on public.task_notes
  for delete to authenticated using (author_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Auto Reschedule (System Scheduler)
--    Taskurile nefinalizate, nerecurente, programate înainte de p_today
--    trec pe p_today, iar prioritatea crește cu un nivel (maxim HIGH).
--    Aplicația o apelează la încărcare; opțional o poți programa și la 23:59 (vezi mai jos).
-- ---------------------------------------------------------------------
create or replace function public.reschedule_overdue(p_today date)
returns table (out_task_id uuid, out_title text, out_old_priority text, out_new_priority text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with moved as (
    select t.id as mid, t.priority as old_p
    from public.tasks t
    where t.status <> 'Completed'
      and t.recurrence is null
      and t.scheduled_date < p_today
  ),
  upd as (
    update public.tasks t
       set scheduled_date = p_today,
           priority = case t.priority when 'LOW' then 'MEDIUM' else 'HIGH' end
      from moved m
     where t.id = m.mid
    returning t.id as uid, t.title as utitle, m.old_p as uold, t.priority as unew
  )
  select upd.uid, upd.utitle, upd.uold, upd.unew from upd;
end;
$$;

revoke all on function public.reschedule_overdue(date) from public;
grant execute on function public.reschedule_overdue(date) to authenticated;

-- (OPȚIONAL) rulare automată în fiecare seară, chiar dacă nimeni nu deschide aplicația.
-- Supabase → Database → Extensions → activează "pg_cron", apoi rulează separat:
--   select cron.schedule('taskflow-auto-reschedule', '59 21 * * *',
--     $$ select public.reschedule_overdue(current_date + 1) $$);
-- (21:59 UTC = 23:59 în România iarna; 20:59 UTC vara.)

-- ---------------------------------------------------------------------
-- 6. Proiecte de start
-- ---------------------------------------------------------------------
insert into public.projects (name, description, color)
select 'TaskFlow Core', 'Core product design and development', '#68766F'
where not exists (select 1 from public.projects where name = 'TaskFlow Core');

insert into public.projects (name, description, color)
select 'HMU SE-2026', 'Software engineering coursework', '#B59A6A'
where not exists (select 1 from public.projects where name = 'HMU SE-2026');

-- ---------------------------------------------------------------------
-- 7. PRIMUL ADMINISTRATOR – schimbă emailul cu al tău și rulează:
-- ---------------------------------------------------------------------
-- update public.profiles set role = 'ADMINISTRATOR' where email = 'emailul.tau@example.com';
