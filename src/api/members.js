import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from 'lib/supabase'
import { cleanEmail, unwrap } from './helpers'
import { queryKeys } from './queryKeys'

export const useMembers = groupId =>
  useQuery({
    queryKey: queryKeys.members(groupId),
    enabled: !!groupId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('group_members')
          .select(
            // disambiguate: group_members has FKs to profiles on both
            // user_id and added_by
            'user_id, added_by, created_at, profile:profiles!group_members_user_id_fkey(id, email)',
          )
          .eq('group_id', groupId)
          .order('created_at', { ascending: true }),
      )

      return rows.map(row => ({
        userId: row.user_id,
        email: row.profile?.email ?? '',
        addedBy: row.added_by,
        createdAt: row.created_at,
      }))
    },
  })

export const useAddMember = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, email }) =>
      unwrap(
        await supabase.rpc('add_member_by_email', {
          gid: groupId,
          member_email: cleanEmail(email),
        }),
      ),
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}

export const useRemoveMember = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, userId }) =>
      unwrap(
        await supabase
          .from('group_members')
          .delete()
          .eq('group_id', groupId)
          .eq('user_id', userId),
      ),
    onSuccess: (_data, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.members(groupId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups })
    },
  })
}
