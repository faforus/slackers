import { supabase } from './supabase'

// Dev helper — dumps the signed-in user + session to the Metro console.
// Wired into the auth store (logs on launch and on every auth change) and also
// exposed as `global.logMe()` so you can call it from the debugger any time.
export const logUser = async (label = 'auth') => {
  if (!__DEV__) {
    return null
  }

  const [{ data: sessionData }, { data: userData }] = await Promise.all([
    supabase.auth.getSession(),
    supabase.auth.getUser(),
  ])

  const session = sessionData?.session ?? null
  const user = userData?.user ?? session?.user ?? null

  if (!user) {
    console.log(`[${label}] not signed in`)
    return null
  }

  console.log(`[${label}] user`, {
    id: user.id,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at,
    emailConfirmedAt: user.email_confirmed_at,
    appMetadata: user.app_metadata,
    userMetadata: user.user_metadata,
  })

  if (session) {
    console.log(`[${label}] session`, {
      expiresAt: session.expires_at
        ? new Date(session.expires_at * 1000).toISOString()
        : null,
      tokenType: session.token_type,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
    })
  }

  return { user, session }
}

if (__DEV__ && typeof globalThis !== 'undefined') {
  globalThis.logMe = logUser
}
