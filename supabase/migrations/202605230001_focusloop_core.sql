create extension if not exists pgcrypto;
create schema if not exists private;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  timezone text not null default 'Europe/Zurich',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default '',
  target_count integer not null default 1,
  icon text not null default 'target',
  color text not null default '#22c879',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.daily_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  date date not null,
  completed boolean not null default false,
  current_count integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  current_count integer not null default 0,
  best_count integer not null default 0,
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_key text not null,
  progress numeric(5,4) not null default 0,
  unlocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.statistics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_type text not null,
  period_start date not null,
  completed_goals integer not null default 0,
  total_goals integer not null default 0,
  average_percentage numeric(5,2) not null default 0,
  perfect_days integer not null default 0,
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists handle_auth_user_created on auth.users;
create trigger handle_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists set_goals_updated_at on public.goals;
create trigger set_goals_updated_at
  before update on public.goals
  for each row execute function private.set_updated_at();

drop trigger if exists set_daily_completions_updated_at on public.daily_completions;
create trigger set_daily_completions_updated_at
  before update on public.daily_completions
  for each row execute function private.set_updated_at();

drop trigger if exists set_streaks_updated_at on public.streaks;
create trigger set_streaks_updated_at
  before update on public.streaks
  for each row execute function private.set_updated_at();

drop trigger if exists set_achievements_updated_at on public.achievements;
create trigger set_achievements_updated_at
  before update on public.achievements
  for each row execute function private.set_updated_at();

drop trigger if exists set_statistics_updated_at on public.statistics;
create trigger set_statistics_updated_at
  before update on public.statistics
  for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.daily_completions enable row level security;
alter table public.streaks enable row level security;
alter table public.achievements enable row level security;
alter table public.statistics enable row level security;

drop policy if exists "Profiles can read own row" on public.profiles;
create policy "Profiles can read own row"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Profiles can insert own row" on public.profiles;
create policy "Profiles can insert own row"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Profiles can update own row" on public.profiles;
create policy "Profiles can update own row"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Profiles can delete own row" on public.profiles;
create policy "Profiles can delete own row"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Goals can read own rows" on public.goals;
drop policy if exists "Goals are isolated by owner" on public.goals;
create policy "Goals can read own rows"
  on public.goals for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Goals can insert own rows" on public.goals;
create policy "Goals can insert own rows"
  on public.goals for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Goals can update own rows" on public.goals;
create policy "Goals can update own rows"
  on public.goals for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Goals can delete own rows" on public.goals;
create policy "Goals can delete own rows"
  on public.goals for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Daily completions can read own rows" on public.daily_completions;
drop policy if exists "Daily completions are readable by owner" on public.daily_completions;
create policy "Daily completions can read own rows"
  on public.daily_completions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Daily completions can insert own rows" on public.daily_completions;
drop policy if exists "Daily completions are insertable by owner" on public.daily_completions;
create policy "Daily completions can insert own rows"
  on public.daily_completions for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.goals
      where goals.id = goal_id
        and goals.user_id = (select auth.uid())
    )
  );

drop policy if exists "Daily completions can update own rows" on public.daily_completions;
drop policy if exists "Daily completions are updatable by owner" on public.daily_completions;
create policy "Daily completions can update own rows"
  on public.daily_completions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.goals
      where goals.id = goal_id
        and goals.user_id = (select auth.uid())
    )
  );

drop policy if exists "Daily completions can delete own rows" on public.daily_completions;
drop policy if exists "Daily completions are deletable by owner" on public.daily_completions;
create policy "Daily completions can delete own rows"
  on public.daily_completions for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Streaks can read own rows" on public.streaks;
drop policy if exists "Streaks are isolated by owner" on public.streaks;
create policy "Streaks can read own rows"
  on public.streaks for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Streaks can insert own rows" on public.streaks;
create policy "Streaks can insert own rows"
  on public.streaks for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Streaks can update own rows" on public.streaks;
create policy "Streaks can update own rows"
  on public.streaks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Streaks can delete own rows" on public.streaks;
create policy "Streaks can delete own rows"
  on public.streaks for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Achievements can read own rows" on public.achievements;
drop policy if exists "Achievements are isolated by owner" on public.achievements;
create policy "Achievements can read own rows"
  on public.achievements for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Achievements can insert own rows" on public.achievements;
create policy "Achievements can insert own rows"
  on public.achievements for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Achievements can update own rows" on public.achievements;
create policy "Achievements can update own rows"
  on public.achievements for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Achievements can delete own rows" on public.achievements;
create policy "Achievements can delete own rows"
  on public.achievements for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Statistics can read own rows" on public.statistics;
drop policy if exists "Statistics are isolated by owner" on public.statistics;
create policy "Statistics can read own rows"
  on public.statistics for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Statistics can insert own rows" on public.statistics;
create policy "Statistics can insert own rows"
  on public.statistics for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Statistics can update own rows" on public.statistics;
create policy "Statistics can update own rows"
  on public.statistics for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Statistics can delete own rows" on public.statistics;
create policy "Statistics can delete own rows"
  on public.statistics for delete to authenticated
  using ((select auth.uid()) = user_id);

insert into public.profiles (id, email)
select id, email
from auth.users
on conflict (id) do update
  set email = excluded.email,
      updated_at = now();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.goals,
  public.daily_completions,
  public.streaks,
  public.achievements,
  public.statistics
to authenticated;

create index if not exists profiles_email_idx
  on public.profiles (email);

create index if not exists goals_user_active_order_idx
  on public.goals (user_id, archived_at, sort_order, created_at);

create index if not exists goals_user_created_idx
  on public.goals (user_id, created_at);

create unique index if not exists daily_completions_goal_date_unique_idx
  on public.daily_completions (goal_id, date);

create index if not exists daily_completions_user_date_idx
  on public.daily_completions (user_id, date);

create index if not exists daily_completions_goal_date_idx
  on public.daily_completions (goal_id, date);

create unique index if not exists streaks_user_unique_idx
  on public.streaks (user_id);

create unique index if not exists achievements_user_key_unique_idx
  on public.achievements (user_id, achievement_key);

create unique index if not exists statistics_user_period_unique_idx
  on public.statistics (user_id, period_type, period_start);

create index if not exists statistics_user_period_idx
  on public.statistics (user_id, period_type, period_start);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'goals_title_length'
      and conrelid = 'public.goals'::regclass
  ) then
    alter table public.goals
      add constraint goals_title_length
      check (char_length(trim(title)) between 1 and 160);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'goals_target_count_positive'
      and conrelid = 'public.goals'::regclass
  ) then
    alter table public.goals
      add constraint goals_target_count_positive
      check (target_count > 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'daily_completions_current_count_nonnegative'
      and conrelid = 'public.daily_completions'::regclass
  ) then
    alter table public.daily_completions
      add constraint daily_completions_current_count_nonnegative
      check (current_count >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'streaks_nonnegative'
      and conrelid = 'public.streaks'::regclass
  ) then
    alter table public.streaks
      add constraint streaks_nonnegative
      check (current_count >= 0 and best_count >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'achievements_progress_range'
      and conrelid = 'public.achievements'::regclass
  ) then
    alter table public.achievements
      add constraint achievements_progress_range
      check (progress >= 0 and progress <= 1);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'statistics_period_type_valid'
      and conrelid = 'public.statistics'::regclass
  ) then
    alter table public.statistics
      add constraint statistics_period_type_valid
      check (period_type in ('day', 'week', 'month', 'year'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'statistics_totals_nonnegative'
      and conrelid = 'public.statistics'::regclass
  ) then
    alter table public.statistics
      add constraint statistics_totals_nonnegative
      check (completed_goals >= 0 and total_goals >= 0 and perfect_days >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'statistics_average_range'
      and conrelid = 'public.statistics'::regclass
  ) then
    alter table public.statistics
      add constraint statistics_average_range
      check (average_percentage >= 0 and average_percentage <= 100);
  end if;
end $$;
