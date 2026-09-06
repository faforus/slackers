import { create } from 'zustand'

import { supabase } from 'lib/supabase'
import { logUser } from 'lib/logUser'
import { queryClient } from './queryClient'

// status: 'loading' until the first session check resolves, then 'signedIn' /
// 'signedOut'. supabase-js keeps the session fresh in AsyncStorage on its own.
const useAuthStore = create((set, get) => ({
  status: 'loading',
  session: null,
  user: null,

  init: async () => {
    const { data } = await supabase.auth.getSession()
    const session = data.session ?? null

    // No one signed in on this launch — make sure a previous user's persisted
    // react-query cache can't show through.
    if (!session) {
      queryClient.clear()
    }

    set({
      session,
      user: session?.user ?? null,
      status: session ? 'signedIn' : 'signedOut',
    })

    logUser('launch')

    supabase.auth.onAuthStateChange((event, nextSession) => {
      const prevUserId = get().user?.id
      const nextUserId = nextSession?.user?.id ?? null

      set({
        session: nextSession ?? null,
        user: nextSession?.user ?? null,
        status: nextSession ? 'signedIn' : 'signedOut',
      })

      if (event === 'SIGNED_OUT' || (prevUserId && prevUserId !== nextUserId)) {
        queryClient.clear()
      }

      logUser(event)
    })
  },

  signIn: async ({ email, password }) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      throw error
    }
  },

  signOut: async () => {
    await supabase.auth.signOut()
    queryClient.clear()
  },
}))

export default useAuthStore

export const initAuth = () => useAuthStore.getState().init()

export const useAuthStatus = () => useAuthStore(state => state.status)

export const useCurrentUser = () => useAuthStore(state => state.user)

export const useCurrentEmail = () =>
  useAuthStore(state =>
    state.user?.email ? state.user.email.toLowerCase() : null,
  )
