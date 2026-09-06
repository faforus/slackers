import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from 'lib/supabase'
import { latinize } from 'lib/latinize'
import { queryKeys } from './queryKeys'
import { unwrap } from './helpers'

export const normalizeTask = row => ({
  id: row.id,
  groupId: row.group_id,
  name: row.name,
  latinizedName: row.latinized_name ?? latinize(row.name),
  priority: row.priority ?? 2,
  status: row.status ?? 'pending',
  deadlineType: row.deadline_type ?? 'none',
  currentDeadline: row.current_deadline ?? null,
  repeatRule: row.repeat_rule ?? null,
  reminderLeadMinutes: row.reminder_lead_minutes ?? null,
  assignedTo: row.assigned_to ?? null,
  createdBy: row.created_by ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  completedBy: row.completed_by ?? null,
  completionDate: row.completion_date ?? null,
  underminedBy: row.undermined_by ?? null,
  underminedReason: row.undermined_reason ?? null,
  underminedAt: row.undermined_at ?? null,
})

// snake_case patch from a camelCase task-shaped object (only defined keys).
const toRow = input => {
  const row = {}
  if (input.name !== undefined) {
    row.name = input.name.trim()
    row.latinized_name = latinize(input.name)
  }
  if (input.priority !== undefined) row.priority = input.priority
  if (input.assignedTo !== undefined) row.assigned_to = input.assignedTo || null
  if (input.deadlineType !== undefined) row.deadline_type = input.deadlineType
  if (input.currentDeadline !== undefined)
    row.current_deadline = input.currentDeadline || null
  if (input.repeatRule !== undefined) row.repeat_rule = input.repeatRule || null
  if (input.reminderLeadMinutes !== undefined)
    row.reminder_lead_minutes = input.reminderLeadMinutes ?? null
  return row
}

export const useTasks = groupId =>
  useQuery({
    queryKey: queryKeys.tasks(groupId),
    enabled: !!groupId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('tasks')
          .select('*')
          .eq('group_id', groupId)
          .order('status', { ascending: true })
          .order('priority', { ascending: false })
          .order('current_deadline', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false }),
      )

      return rows.map(normalizeTask)
    },
  })

const invalidate = (queryClient, groupId) => {
  queryClient.invalidateQueries({ queryKey: queryKeys.tasks(groupId) })
  queryClient.invalidateQueries({ queryKey: queryKeys.groups })
}

export const useCreateTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, ...input }) =>
      normalizeTask(
        unwrap(
          await supabase
            .from('tasks')
            .insert({ group_id: groupId, ...toRow(input) })
            .select('*')
            .single(),
        ),
      ),
    onSuccess: (_data, { groupId }) => invalidate(queryClient, groupId),
  })
}

export const useUpdateTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, id, ...input }) =>
      normalizeTask(
        unwrap(
          await supabase
            .from('tasks')
            .update(toRow(input))
            .eq('group_id', groupId)
            .eq('id', id)
            .select('*')
            .single(),
        ),
      ),
    onSuccess: (_data, { groupId }) => invalidate(queryClient, groupId),
  })
}

// Mark the current cycle done (repeating tasks roll forward; one-offs complete).
export const useCompleteTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }) =>
      normalizeTask(unwrap(await supabase.rpc('complete_task', { task_id: id }))),
    onMutate: async ({ groupId, id }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks(groupId) })
      const previous = queryClient.getQueryData(queryKeys.tasks(groupId))
      queryClient.setQueryData(queryKeys.tasks(groupId), old =>
        (old ?? []).map(task =>
          task.id === id ? { ...task, status: 'completed' } : task,
        ),
      )
      return { previous, groupId }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          queryKeys.tasks(context.groupId),
          context.previous,
        )
      }
    },
    onSettled: (_data, _error, { groupId }) => invalidate(queryClient, groupId),
  })
}

// Reject the active completion (creator only). `reason` optional.
export const useUndermineTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }) =>
      normalizeTask(
        unwrap(
          await supabase.rpc('undermine_task', {
            task_id: id,
            reason: reason ?? '',
          }),
        ),
      ),
    onSuccess: (_data, { groupId }) => invalidate(queryClient, groupId),
  })
}

export const useDeleteTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, id }) =>
      unwrap(
        await supabase
          .from('tasks')
          .delete()
          .eq('group_id', groupId)
          .eq('id', id),
      ),
    onSuccess: (_data, { groupId }) => invalidate(queryClient, groupId),
  })
}
