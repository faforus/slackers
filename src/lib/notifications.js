import { useEffect } from 'react'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'

import { supabase } from './supabase'

// Show a banner even when the app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

let inFlight = null

const log = (...args) => {
  if (__DEV__) {
    console.log('[push]', ...args)
  }
}

const getProjectId = () => {
  const id =
    Constants?.expoConfig?.extra?.eas?.projectId ||
    Constants?.easConfig?.projectId ||
    null
  return id || null
}

// Ask permission, get the Expo push token, and store it in `push_tokens`.
// Idempotent and safe to call on every launch; resolves to the token or null.
export const registerPushToken = async () => {
  if (inFlight) {
    return inFlight
  }

  inFlight = (async () => {
    if (!Device.isDevice) {
      log('skipped — not a physical device (emulators can’t get a token)')
      return null
    }

    // Ask first, so the OS prompt shows regardless of the rest.
    const current = await Notifications.getPermissionsAsync()
    let granted = current.granted
    if (!granted && current.canAskAgain) {
      granted = (await Notifications.requestPermissionsAsync()).granted
    }
    if (!granted) {
      log('permission not granted')
      return null
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.DEFAULT,
      })
    }

    const projectId = getProjectId()
    if (!projectId) {
      log(
        'no EAS projectId in app config — run `eas init`, then rebuild. ' +
          'Permission is granted; only the token step is blocked.',
      )
      return null
    }

    let token
    try {
      token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
    } catch (error) {
      log('getExpoPushTokenAsync failed:', error?.message || error)
      return null
    }
    if (!token) {
      log('no token returned')
      return null
    }
    log('token:', token)

    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) {
      log('no signed-in user — not saving token')
      return null
    }

    const { error } = await supabase.from('push_tokens').upsert(
      {
        token,
        user_id: userId,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'token' },
    )
    if (error) {
      log('failed to save token:', error.message)
    } else {
      log('saved token for user', userId)
    }

    return token
  })().finally(() => {
    inFlight = null
  })

  return inFlight
}

// Mount once inside the signed-in tree.
export const usePushRegistration = () => {
  useEffect(() => {
    registerPushToken().catch(error => log('registration failed', error))
  }, [])
}

if (__DEV__ && typeof globalThis !== 'undefined') {
  globalThis.registerPushToken = registerPushToken
}
