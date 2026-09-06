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

const getProjectId = () =>
  Constants?.expoConfig?.extra?.eas?.projectId ??
  Constants?.easConfig?.projectId ??
  null

// Ask permission, get the Expo push token, and store it in `push_tokens`.
// Idempotent and safe to call on every launch; resolves to the token or null.
export const registerPushToken = async () => {
  if (inFlight) {
    return inFlight
  }

  inFlight = (async () => {
    if (!Device.isDevice) {
      return null
    }

    const projectId = getProjectId()
    if (!projectId) {
      console.warn(
        'No EAS projectId in app config — skipping push registration. ' +
          'Run `eas init` or set extra.eas.projectId in app.json.',
      )
      return null
    }

    const current = await Notifications.getPermissionsAsync()
    let granted = current.granted
    if (!granted && current.canAskAgain) {
      granted = (await Notifications.requestPermissionsAsync()).granted
    }
    if (!granted) {
      return null
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.DEFAULT,
      })
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    })
    if (!token) {
      return null
    }

    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) {
      return null
    }

    await supabase.from('push_tokens').upsert(
      {
        token,
        user_id: userId,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'token' },
    )

    return token
  })().finally(() => {
    inFlight = null
  })

  return inFlight
}

// Mount once inside the signed-in tree.
export const usePushRegistration = () => {
  useEffect(() => {
    registerPushToken().catch(error =>
      console.warn('Push registration failed', error),
    )
  }, [])
}
