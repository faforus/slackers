-- ============================================================================
--  Slackers — database schema
--  Run this once in the Supabase dashboard → SQL Editor (or via the CLI).
--  Safe to re-run: everything is guarded / created-or-replaced.
-- ============================================================================

-- ----------------------------------------------------------------------------
--  Helpers
-- ----------------------------------------------------------------------------

-- The signed-in user's email, lowercased. Used everywhere membership is by
-- email so a friend can be added before they have ever logged in.
create or replace function public.current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

-- Is the current user a member of the given group?
-- SECURITY DEFINER so it reads group_members WITHOUT triggering that table's
-- RLS — this is what keeps the group <-> group_members policies from recursing.
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members m
    where m.group_id = gid
      and m.email = public.current_email()
  )
$$;

-- Generic "bump updated_at" trigger fn.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

-- ----------------------------------------------------------------------------
--  Tables
-- ----------------------------------------------------------------------------

create table if not exists public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  email      text not null,
  added_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (group_id, email)
);
create index if not exists group_members_group_idx on public.group_members (group_id);
create index if not exists group_members_email_idx on public.group_members (email);

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  notes       text,
  done        boolean not null default false,
  assigned_to text,                                   -- a member email, optional
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tasks_group_idx on public.tasks (group_id);

-- ----------------------------------------------------------------------------
--  Triggers
-- ----------------------------------------------------------------------------

-- Always store member emails trimmed + lowercased.
create or replace function public.normalize_member_email()
returns trigger
language plpgsql
as $$
begin
  new.email = lower(btrim(new.email));
  return new;
end
$$;

drop trigger if exists group_members_normalize_email on public.group_members;
create trigger group_members_normalize_email
  before insert or update on public.group_members
  for each row execute function public.normalize_member_email();

-- Whoever creates a group is automatically a member of it.
create or replace function public.add_group_creator_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, email, added_by)
  values (new.id, public.current_email(), new.created_by)
  on conflict (group_id, email) do nothing;
  return new;
end
$$;

drop trigger if exists groups_add_creator_membership on public.groups;
create trigger groups_add_creator_membership
  after insert on public.groups
  for each row execute function public.add_group_creator_membership();

drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------------------------------------
--  Row Level Security
-- ----------------------------------------------------------------------------

alter table public.groups          enable row level security;
alter table public.group_members   enable row level security;
alter table public.tasks           enable row level security;

-- groups -----------------------------------------------------------------
drop policy if exists "groups_select" on public.groups;
create policy "groups_select" on public.groups
  for select using (public.is_group_member(id) or created_by = auth.uid());

drop policy if exists "groups_insert" on public.groups;
create policy "groups_insert" on public.groups
  for insert with check (created_by = auth.uid());

drop policy if exists "groups_update" on public.groups;
create policy "groups_update" on public.groups
  for update using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "groups_delete" on public.groups;
create policy "groups_delete" on public.groups
  for delete using (created_by = auth.uid());

-- group_members --------------------------------------------------------------
drop policy if exists "members_select" on public.group_members;
create policy "members_select" on public.group_members
  for select using (
    public.is_group_member(group_id) or email = public.current_email()
  );

drop policy if exists "members_insert" on public.group_members;
create policy "members_insert" on public.group_members
  for insert with check (public.is_group_member(group_id));

drop policy if exists "members_delete" on public.group_members;
create policy "members_delete" on public.group_members
  for delete using (public.is_group_member(group_id));

-- tasks --------------------------------------------------------------------
drop policy if exists "tasks_select" on public.tasks;
create policy "tasks_select" on public.tasks
  for select using (public.is_group_member(group_id));

drop policy if exists "tasks_insert" on public.tasks;
create policy "tasks_insert" on public.tasks
  for insert with check (
    public.is_group_member(group_id) and created_by = auth.uid()
  );

drop policy if exists "tasks_update" on public.tasks;
create policy "tasks_update" on public.tasks
  for update using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "tasks_delete" on public.tasks;
create policy "tasks_delete" on public.tasks
  for delete using (public.is_group_member(group_id));

-- ----------------------------------------------------------------------------
--  Grants (Supabase sets sensible defaults, but be explicit)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete
  on public.groups, public.group_members, public.tasks
  to authenticated;
