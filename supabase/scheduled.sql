-- ============================================================================
--  Slackers — deadline reminders (optional, runs after schema.sql)
--
--  Prerequisites (Dashboard → Database → Extensions): enable  pg_cron.
--  Then run this file once. It scans every 5 min for pending, assigned tasks
--  whose deadline is within `reminder_lead_minutes` and enqueues one
--  'task_reminder' notification per cycle (deduped by the partial unique
--  index on notifications).
-- ============================================================================

create extension if not exists pg_cron;

create or replace function public.scan_task_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r     record;
  count integer := 0;
begin
  for r in
    select t.id, t.name, t.group_id, t.assigned_to, t.current_deadline
    from public.tasks t
    where t.status = 'pending'
      and t.assigned_to is not null
      and t.current_deadline is not null
      and t.reminder_lead_minutes is not null
      and now() >= t.current_deadline - make_interval(mins => t.reminder_lead_minutes)
      and now() <  t.current_deadline
  loop
    perform public.enqueue_notification(
      r.assigned_to, 'task_reminder', r.id, r.group_id, null,
      'Task due soon',
      '"' || r.name || '" is due ' || to_char(r.current_deadline, 'Mon DD, HH24:MI'),
      jsonb_build_object('taskId', r.id, 'groupId', r.group_id),
      r.current_deadline
    );
    count := count + 1;
  end loop;

  return count;
end
$$;

revoke execute on function public.scan_task_reminders() from public, anon, authenticated;

-- (Re)schedule the job.
select cron.unschedule('slackers-task-reminders')
where exists (select 1 from cron.job where jobname = 'slackers-task-reminders');

select cron.schedule(
  'slackers-task-reminders',
  '*/5 * * * *',
  $$ select public.scan_task_reminders() $$
);
