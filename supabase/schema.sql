-- Rulează în Supabase > SQL Editor DOAR dacă nu ai deja un tabel de profiluri.
-- Dacă baza ta are deja alt nume de tabel/coloane, adaptează select-ul din
-- src/infrastructure/api/AuthRepository.ts (toDomainUser).

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  role        text not null default 'TEAM_MEMBER'
              check (role in ('TEAM_MEMBER', 'ADMINISTRATOR')),
  department  text,
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- fiecare utilizator își citește propriul profil
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

-- utilizatorul își poate modifica numele, dar NU rolul (rolul se schimbă doar din dashboard / admin)
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- creează automat profilul la înregistrare (full_name vine din options.data în signUp)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
