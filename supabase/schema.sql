-- ============================================================================
--  Slackers — database schema
--  Run once in Supabase dashboard → SQL Editor. Idempotent; safe to re-run.
--  For scheduled deadline reminders see  scheduled.sql  (needs pg_cron).
--  For actually delivering pushes see    functions/send-push/  (Edge Function).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
--  Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.task_status as enum ('pending', 'completed', 'undermined');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.deadline_type as enum ('none', 'single', 'repeating');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum (
    'task_assigned',
    'task_completed',
    'task_resubmitted',
    'task_undermined',
    'task_reminder'
  );
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
--  profiles — the "User" table, readable from the client (auth.users is not)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);

-- Keep profiles in lockstep with auth.users.
create or replace function public.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(new.email))
  on conflict (id) do update set email = excluded.email;
  return new;
end
$$;

drop trigger if exists on_auth_user_upserted on auth.users;
create trigger on_auth_user_upserted
  after insert or update of email on auth.users
  for each row execute function public.handle_auth_user();

-- Backfill anyone who already exists.
insert into public.profiles (id, email)
select id, lower(email) from auth.users
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
--  push_tokens — Expo push tokens, one row per device, private to the owner
-- ----------------------------------------------------------------------------
create table if not exists public.push_tokens (
  token      text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  platform   text,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

-- ----------------------------------------------------------------------------
--  groups + membership (by user_id)
-- ----------------------------------------------------------------------------
create table if not exists public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null constraint group_members_user_id_fkey
               references public.profiles (id) on delete cascade,
  added_by   uuid constraint group_members_added_by_fkey
               references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

-- ----------------------------------------------------------------------------
--  Membership helpers — SECURITY DEFINER so RLS policies that use them don't
--  recurse back through group_members' own RLS.
-- ----------------------------------------------------------------------------
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = gid and m.user_id = auth.uid()
  )
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

-- Whoever creates a group is a member of it.
create or replace function public.add_group_creator_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, added_by)
  values (new.id, new.created_by, new.created_by)
  on conflict do nothing;
  return new;
end
$$;

drop trigger if exists groups_add_creator on public.groups;
create trigger groups_add_creator
  after insert on public.groups
  for each row execute function public.add_group_creator_membership();

-- Add a member by email (resolves email -> user via profiles).
create or replace function public.add_member_by_email(gid uuid, member_email text)
returns public.group_members
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  result public.group_members;
begin
  if not public.is_group_member(gid) then
    raise exception 'You are not a member of this group' using errcode = '42501';
  end if;

  select id into target
  from public.profiles
  where email = lower(btrim(member_email));

  if target is null then
    raise exception 'No Slackers account for %', member_email using errcode = 'P0002';
  end if;

  insert into public.group_members (group_id, user_id, added_by)
  values (gid, target, auth.uid())
  on conflict (group_id, user_id) do nothing;

  select * into result
  from public.group_members
  where group_id = gid and user_id = target;

  return result;
end
$$;

-- ----------------------------------------------------------------------------
--  tasks
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id                    uuid primary key default gen_random_uuid(),
  group_id              uuid not null references public.groups (id) on delete cascade,
  name                  text not null check (char_length(btrim(name)) between 1 and 200),
  latinized_name        text not null default '',
  priority              smallint not null default 2 check (priority between 1 and 3),
  status                public.task_status not null default 'pending',
  deadline_type         public.deadline_type not null default 'none',
  current_deadline      timestamptz,
  repeat_rule           text,               -- 'daily' | 'weekly' | 'weekly-tuesday' | 'monthly'
  reminder_lead_minutes integer check (reminder_lead_minutes is null or reminder_lead_minutes >= 0),
  assigned_to           uuid references public.profiles (id) on delete set null,
  created_by            uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  completed_by          uuid references public.profiles (id) on delete set null,
  completion_date       timestamptz,
  undermined_by         uuid references public.profiles (id) on delete set null,
  undermined_reason     text,
  undermined_at         timestamptz
);
create index if not exists tasks_group_idx on public.tasks (group_id);
create index if not exists tasks_assigned_idx on public.tasks (assigned_to);
create index if not exists tasks_reminder_scan_idx
  on public.tasks (status, current_deadline)
  where reminder_lead_minutes is not null;

-- latinized_name for accent-insensitive local search; always bump updated_at.
create or replace function public.tasks_before_write()
returns trigger
language plpgsql
as $$
begin
  new.latinized_name := coalesce(nullif(btrim(new.latinized_name), ''), lower(new.name));
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists tasks_biu on public.tasks;
create trigger tasks_biu
  before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- ----------------------------------------------------------------------------
--  task_completion_log — historical record, one row per completion event
-- ----------------------------------------------------------------------------
create table if not exists public.task_completion_log (
  id                uuid primary key default gen_random_uuid(),
  task_id           uuid not null references public.tasks (id) on delete cascade,
  completed_by      uuid references public.profiles (id) on delete set null,
  completed_at      timestamptz not null default now(),
  cycle_deadline    timestamptz,
  status            text not null default 'accepted' check (status in ('accepted', 'undermined')),
  undermined_by     uuid references public.profiles (id) on delete set null,
  undermined_reason text,
  undermined_at     timestamptz
);
create index if not exists tcl_task_idx on public.task_completion_log (task_id, completed_at desc);

-- ----------------------------------------------------------------------------
--  notifications — queue + in-app feed. Rows are written only by the
--  SECURITY DEFINER functions below; the sender (Edge Function) flips sent_at.
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id             uuid primary key default gen_random_uuid(),
  recipient      uuid not null references auth.users (id) on delete cascade,
  type           public.notification_type not null,
  task_id        uuid references public.tasks (id) on delete cascade,
  group_id       uuid references public.groups (id) on delete cascade,
  actor          uuid references public.profiles (id) on delete set null,
  title          text,
  body           text,
  data           jsonb not null default '{}',
  cycle_deadline timestamptz,
  created_at     timestamptz not null default now(),
  sent_at        timestamptz,
  read_at        timestamptz
);
create index if not exists notifications_recipient_idx
  on public.notifications (recipient, created_at desc);
create index if not exists notifications_unsent_idx
  on public.notifications (created_at) where sent_at is null;
create unique index if not exists notifications_reminder_dedupe
  on public.notifications (task_id, cycle_deadline) where type = 'task_reminder';

create or replace function public.enqueue_notification(
  p_recipient uuid,
  p_type      public.notification_type,
  p_task      uuid,
  p_group     uuid,
  p_actor     uuid,
  p_title     text,
  p_body      text,
  p_data      jsonb default '{}',
  p_cycle     timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- never notify nobody, and never notify the person who caused the event
  if p_recipient is null or p_recipient = p_actor then
    return;
  end if;

  insert into public.notifications
    (recipient, type, task_id, group_id, actor, title, body, data, cycle_deadline)
  values
    (p_recipient, p_type, p_task, p_group, p_actor, p_title, p_body,
     coalesce(p_data, '{}'::jsonb), p_cycle)
  on conflict do nothing;   -- dedupe reminders via the partial unique index
end
$$;

-- ----------------------------------------------------------------------------
--  Repeating-deadline arithmetic
-- ----------------------------------------------------------------------------
create or replace function public.next_deadline(from_ts timestamptz, rule text)
returns timestamptz
language plpgsql
immutable
as $$
declare
  base       timestamptz := coalesce(from_ts, now());
  target_dow int;
  cur_dow    int;
  days_ahead int;
begin
  if rule is null then
    return null;
  elsif rule = 'daily' then
    return base + interval '1 day';
  elsif rule = 'weekly' then
    return base + interval '7 days';
  elsif rule = 'monthly' then
    return base + interval '1 month';
  elsif rule like 'weekly-%' then
    target_dow := case lower(split_part(rule, '-', 2))
      when 'sunday' then 0 when 'monday' then 1 when 'tuesday' then 2
      when 'wednesday' then 3 when 'thursday' then 4 when 'friday' then 5
      when 'saturday' then 6 else null end;
    if target_dow is null then
      return base + interval '7 days';
    end if;
    cur_dow := extract(dow from base)::int;
    days_ahead := ((target_dow - cur_dow) + 7) % 7;
    if days_ahead = 0 then
      days_ahead := 7;
    end if;
    return base + make_interval(days => days_ahead);
  else
    return null;
  end if;
end
$$;

-- ----------------------------------------------------------------------------
--  Task lifecycle RPCs (called from the app)
-- ----------------------------------------------------------------------------

-- Mark the current cycle done. Repeating tasks roll to the next cycle;
-- one-off tasks land in 'completed'. Notifies the task creator.
create or replace function public.complete_task(task_id uuid)
returns public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  t           public.tasks;
  prev_status public.task_status;
  cyc         timestamptz;
  actor_email text;
begin
  select * into t from public.tasks where id = task_id for update;
  if not found then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;
  if not public.is_group_member(t.group_id) then
    raise exception 'You are not a member of this group' using errcode = '42501';
  end if;

  prev_status := t.status;
  cyc := t.current_deadline;

  insert into public.task_completion_log (task_id, completed_by, cycle_deadline, status)
  values (t.id, auth.uid(), cyc, 'accepted');

  if t.deadline_type = 'repeating' then
    update public.tasks set
      status = 'pending',
      completed_by = null,
      completion_date = null,
      undermined_by = null, undermined_reason = null, undermined_at = null,
      current_deadline = public.next_deadline(coalesce(cyc, now()), t.repeat_rule)
    where id = t.id
    returning * into t;
  else
    update public.tasks set
      status = 'completed',
      completed_by = auth.uid(),
      completion_date = now(),
      undermined_by = null, undermined_reason = null, undermined_at = null
    where id = t.id
    returning * into t;
  end if;

  select email into actor_email from public.profiles where id = auth.uid();
  perform public.enqueue_notification(
    t.created_by,
    case when prev_status = 'undermined' then 'task_resubmitted' else 'task_completed' end,
    t.id, t.group_id, auth.uid(),
    case when prev_status = 'undermined' then 'Task resubmitted' else 'Task completed' end,
    coalesce(actor_email, 'Someone') || ' '
      || case when prev_status = 'undermined' then 'resubmitted' else 'completed' end
      || ' "' || t.name || '"',
    jsonb_build_object('taskId', t.id, 'groupId', t.group_id)
  );

  return t;
end
$$;

-- Reject the active completion. Creator only. Notifies whoever completed it.
create or replace function public.undermine_task(task_id uuid, reason text)
returns public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  t           public.tasks;
  actor_email text;
  clean       text := nullif(btrim(reason), '');
begin
  select * into t from public.tasks where id = task_id for update;
  if not found then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;
  if not public.is_group_member(t.group_id) then
    raise exception 'You are not a member of this group' using errcode = '42501';
  end if;
  if auth.uid() is distinct from t.created_by then
    raise exception 'Only the task creator can send a task back' using errcode = '42501';
  end if;
  if t.status <> 'completed' then
    raise exception 'This task is not awaiting review' using errcode = 'P0001';
  end if;

  update public.tasks set
    status = 'undermined',
    undermined_by = auth.uid(),
    undermined_reason = clean,
    undermined_at = now()
  where id = t.id
  returning * into t;

  update public.task_completion_log set
    status = 'undermined',
    undermined_by = auth.uid(),
    undermined_reason = clean,
    undermined_at = now()
  where id = (
    select id from public.task_completion_log
    where task_id = t.id and status = 'accepted'
    order by completed_at desc
    limit 1
  );

  select email into actor_email from public.profiles where id = auth.uid();
  perform public.enqueue_notification(
    coalesce(t.completed_by, t.assigned_to),
    'task_undermined', t.id, t.group_id, auth.uid(),
    'Task sent back',
    coalesce(actor_email, 'Someone') || ' sent back "' || t.name || '"'
      || case when clean is not null then ': ' || clean else '' end,
    jsonb_build_object('taskId', t.id, 'groupId', t.group_id, 'reason', clean)
  );

  return t;
end
$$;

-- Assignment notifications — fires on create-with-assignee and on reassignment,
-- whether the app writes assigned_to directly or via an RPC.
create or replace function public.tasks_notify_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_email text;
begin
  if new.assigned_to is not null
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    select email into actor_email from public.profiles where id = auth.uid();
    perform public.enqueue_notification(
      new.assigned_to, 'task_assigned', new.id, new.group_id, auth.uid(),
      'New task for you',
      coalesce(actor_email, 'Someone') || ' assigned you "' || new.name || '"',
      jsonb_build_object('taskId', new.id, 'groupId', new.group_id)
    );
  end if;
  return new;
end
$$;

drop trigger if exists tasks_aiu_notify_assignment on public.tasks;
create trigger tasks_aiu_notify_assignment
  after insert or update of assigned_to on public.tasks
  for each row execute function public.tasks_notify_assignment();

-- ----------------------------------------------------------------------------
--  Row Level Security
-- ----------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.push_tokens        enable row level security;
alter table public.groups             enable row level security;
alter table public.group_members      enable row level security;
alter table public.tasks              enable row level security;
alter table public.task_completion_log enable row level security;
alter table public.notifications      enable row level security;

-- profiles: yourself + anyone you share a group with
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.shares_group_with(id));

-- push_tokens: strictly your own
drop policy if exists push_tokens_all on public.push_tokens;
create policy push_tokens_all on public.push_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- groups
drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups
  for select using (public.is_group_member(id) or created_by = auth.uid());

drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups
  for insert with check (created_by = auth.uid());

drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups
  for update using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists groups_delete on public.groups;
create policy groups_delete on public.groups
  for delete using (created_by = auth.uid());

-- group_members: members see the roster; members add others; the owner row
-- can't be removed (owner leaves by deleting the group).
drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members
  for select using (public.is_group_member(group_id) or user_id = auth.uid());

drop policy if exists members_insert on public.group_members;
create policy members_insert on public.group_members
  for insert with check (public.is_group_member(group_id));

drop policy if exists members_delete on public.group_members;
create policy members_delete on public.group_members
  for delete using (
    public.is_group_member(group_id)
    and user_id <> (select g.created_by from public.groups g where g.id = group_id)
  );

-- tasks: anything within a group you belong to
drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks
  for select using (public.is_group_member(group_id));

drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks
  for insert with check (public.is_group_member(group_id) and created_by = auth.uid());

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks
  for update using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks
  for delete using (public.is_group_member(group_id));

-- completion log: readable to the group, written only by RPCs
drop policy if exists tcl_select on public.task_completion_log;
create policy tcl_select on public.task_completion_log
  for select using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id and public.is_group_member(t.group_id)
    )
  );

-- notifications: only your own; you may flip read_at / delete them
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select using (recipient = auth.uid());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update using (recipient = auth.uid()) with check (recipient = auth.uid());

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete using (recipient = auth.uid());

-- ----------------------------------------------------------------------------
--  Grants
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.push_tokens, public.groups, public.group_members,
  public.tasks, public.task_completion_log, public.notifications
  to authenticated;

-- Internal helpers must not be callable directly by clients.
revoke execute on function
  public.handle_auth_user(),
  public.add_group_creator_membership(),
  public.tasks_before_write(),
  public.tasks_notify_assignment(),
  public.enqueue_notification(uuid, public.notification_type, uuid, uuid, uuid, text, text, jsonb, timestamptz)
  from public, anon, authenticated;

-- Client-callable RPCs.
grant execute on function
  public.add_member_by_email(uuid, text),
  public.complete_task(uuid),
  public.undermine_task(uuid, text),
  public.is_group_member(uuid),
  public.shares_group_with(uuid)
  to authenticated;
