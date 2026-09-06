import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from 'lib/supabase'
import { queryKeys } from './queryKeys'
import { unwrap } from './helpers'

const normalizeTask = row => ({
  id: row.id,
  groupId: row.group_id,
  title: row.title,
  notes: row.notes ?? '',
  done: row.done,
  assignedTo: row.assigned_to ?? null,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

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
          .order('done', { ascending: true })
          .order('created_at', { ascending: false }),
      )

      return rows.map(normalizeTask)
    },
  })

export const useCreateTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, title, notes, assignedTo }) =>
      normalizeTask(
        unwrap(
          await supabase
            .from('tasks')
            .insert({
              group_id: groupId,
              title: title.trim(),
              notes: notes?.trim() || null,
              assigned_to: assignedTo || null,
            })
            .select('*')
            .single(),
        ),
      ),
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}

export const useUpdateTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, id, title, notes, assignedTo, done }) => {
      const patch = {}
      if (title !== undefined) patch.title = title.trim()
      if (notes !== undefined) patch.notes = notes?.trim() || null
      if (assignedTo !== undefined) patch.assigned_to = assignedTo || null
      if (done !== undefined) patch.done = done

      return normalizeTask(
        unwrap(
          await supabase
            .from('tasks')
            .update(patch)
            .eq('group_id', groupId)
            .eq('id', id)
            .select('*')
            .single(),
        ),
      )
    },
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}

export const useToggleTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, id, done }) =>
      unwrap(
        await supabase
          .from('tasks')
          .update({ done })
          .eq('group_id', groupId)
          .eq('id', id),
      ),
    // Optimistic — checking a box should feel instant.
    onMutate: async ({ groupId, id, done }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks(groupId) })
      const previous = queryClient.getQueryData(queryKeys.tasks(groupId))

      queryClient.setQueryData(queryKeys.tasks(groupId), old =>
        (old ?? []).map(task => (task.id === id ? { ...task, done } : task)),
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
    onSettled: (_data, _error, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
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
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}
