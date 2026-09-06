import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from 'lib/supabase'
import { cleanEmail, unwrap } from './helpers'
import { queryKeys } from './queryKeys'

const normalizeGroup = row => ({
  id: row.id,
  name: row.name,
  createdBy: row.created_by,
  createdAt: row.created_at,
  memberCount: row.group_members?.[0]?.count ?? 0,
  openTaskCount: row.tasks?.[0]?.count ?? 0,
})

// Every group the current user can see (RLS already scopes this to their
// memberships), with member + open-task counts for the dashboard.
export const useGroups = () =>
  useQuery({
    queryKey: queryKeys.groups,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('groups')
          .select(
            'id, name, created_by, created_at, group_members(count), tasks(count)',
          )
          .eq('tasks.done', false)
          .order('created_at', { ascending: false }),
      )

      return rows.map(normalizeGroup)
    },
  })

export const useGroup = id =>
  useQuery({
    queryKey: queryKeys.group(id),
    enabled: !!id,
    queryFn: async () => {
      const row = unwrap(
        await supabase
          .from('groups')
          .select('id, name, created_by, created_at')
          .eq('id', id)
          .single(),
      )

      return {
        id: row.id,
        name: row.name,
        createdBy: row.created_by,
        createdAt: row.created_at,
      }
    },
  })

export const useCreateGroup = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ name, emails = [] }) => {
      const group = unwrap(
        await supabase
          .from('groups')
          .insert({ name: name.trim() })
          .select('id')
          .single(),
      )

      const extra = [...new Set(emails.map(cleanEmail).filter(Boolean))]

      if (extra.length) {
        unwrap(
          await supabase
            .from('group_members')
            .upsert(
              extra.map(email => ({ group_id: group.id, email })),
              { onConflict: 'group_id,email', ignoreDuplicates: true },
            ),
        )
      }

      return group
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.groups }),
  })
}

export const useRenameGroup = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name }) =>
      unwrap(
        await supabase.from('groups').update({ name: name.trim() }).eq('id', id),
      ),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
      queryClient.invalidateQueries({ queryKey: queryKeys.group(id) })
    },
  })
}

export const useDeleteGroup = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }) =>
      unwrap(await supabase.from('groups').delete().eq('id', id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.groups }),
  })
}
