import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from 'lib/supabase'
import { cleanEmail, isUniqueViolation, unwrap } from './helpers'
import { queryKeys } from './queryKeys'

export const useMembers = groupId =>
  useQuery({
    queryKey: queryKeys.members(groupId),
    enabled: !!groupId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('group_members')
          .select('id, email, added_by, created_at')
          .eq('group_id', groupId)
          .order('created_at', { ascending: true }),
      )

      return rows.map(row => ({
        id: row.id,
        email: row.email,
        addedBy: row.added_by,
        createdAt: row.created_at,
      }))
    },
  })

export const useAddMember = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, email }) => {
      const { error } = await supabase
        .from('group_members')
        .insert({ group_id: groupId, email: cleanEmail(email) })

      // Already a member — treat as a no-op success.
      if (error && !isUniqueViolation(error)) {
        throw error
      }
    },
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}

export const useRemoveMember = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, id }) =>
      unwrap(
        await supabase
          .from('group_members')
          .delete()
          .eq('group_id', groupId)
          .eq('id', id),
      ),
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}
