-- Lorecard Cloud Schema (Supabase / PostgreSQL 17)
-- Follow Supabase Security & Postgres Best Practices:
-- 1. Enable RLS on all exposed tables.
-- 2. Wrap auth.uid() in (select auth.uid()) for cached evaluation.
-- 3. Include both USING and WITH CHECK on UPDATE policies.
-- 4. Grant explicit least-privilege access to anon / authenticated.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.lorecards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  name text not null check (char_length(trim(name)) between 1 and 100),
  alias text not null default '',
  role text not null default '',
  identity text not null default '',
  age text not null default '',
  species text not null default '',
  world text not null default '',
  background text not null default '',
  relations text not null default '',
  goal text not null default '',
  traits text not null default '',
  voice text not null default '',
  example text not null default '',
  tags text not null default '',
  mode text not null default 'mbti' check (mode in ('mbti', 'big')),
  mbti text not null default 'ISFJ' check (mbti ~ '^[EI][SN][TF][JP]$'),
  big integer[] not null default '{45,65,35,65,50}' check (array_length(big, 1) = 5),
  portrait text not null default '',
  image text not null default '' check (char_length(image) <= 350000),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for owner queries and public explore feed
create index if not exists lorecards_user_id_updated_idx
  on public.lorecards (user_id, updated_at desc);

create index if not exists lorecards_public_updated_idx
  on public.lorecards (updated_at desc)
  where is_public = true;

-- Auto-update updated_at with SECURITY INVOKER and locked search_path
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists lorecards_set_updated_at on public.lorecards;
create trigger lorecards_set_updated_at
  before update on public.lorecards
  for each row
  execute function public.set_updated_at();

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.lorecards enable row level security;

-- Profiles RLS policies
drop policy if exists "Public profiles are readable" on public.profiles;
create policy "Public profiles are readable"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Lorecards RLS policies
drop policy if exists "Users can read own lorecards" on public.lorecards;
drop policy if exists "Anyone can read public lorecards" on public.lorecards;
drop policy if exists "Anon can read public lorecards" on public.lorecards;
create policy "Anon can read public lorecards"
  on public.lorecards
  for select
  to anon
  using (is_public = true);

drop policy if exists "Authenticated can read own or public lorecards" on public.lorecards;
create policy "Authenticated can read own or public lorecards"
  on public.lorecards
  for select
  to authenticated
  using ((select auth.uid()) = user_id or is_public = true);

drop policy if exists "Users can insert own lorecards" on public.lorecards;
create policy "Users can insert own lorecards"
  on public.lorecards
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own lorecards" on public.lorecards;
create policy "Users can update own lorecards"
  on public.lorecards
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own lorecards" on public.lorecards;
create policy "Users can delete own lorecards"
  on public.lorecards
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit Data API role grants
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.lorecards to anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.lorecards to authenticated;
