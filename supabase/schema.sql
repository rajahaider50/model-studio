-- Model Studio Phase 6 — Supabase Postgres schema with strict Row Level Security (RLS)
-- Paste into Supabase Dashboard -> SQL Editor -> Run

create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  object_key text not null check (char_length(object_key) between 1 and 320),
  file_size_bytes bigint not null default 0 check (file_size_bytes >= 0),
  look_json jsonb,
  created_at timestamptz not null default now()
);

create index if not exists projects_user_created_idx
  on public.projects (user_id, created_at desc);

alter table public.projects enable row level security;

drop policy if exists "Users read own projects" on public.projects;
create policy "Users read own projects"
  on public.projects for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own projects" on public.projects;
create policy "Users insert own projects"
  on public.projects for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own projects" on public.projects;
create policy "Users delete own projects"
  on public.projects for delete
  using (auth.uid() = user_id);

-- Optional saved looks table
create table if not exists public.looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  look_json jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.looks enable row level security;

drop policy if exists "Users manage own looks" on public.looks;
create policy "Users manage own looks"
  on public.looks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
