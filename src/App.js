import { useEffect, useReducer } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { QueryClientProvider } from '@tanstack/react-query'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { RootSiblingParent } from 'react-native-root-siblings'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'

import * as api from 'api'
import { queryClient } from 'api/queryClient'
import { initAuth } from 'api/auth'
import { i18nReady } from 'lib/i18n'
import 'lib/notifications' // installs the foreground notification handler
import Screens from './views/Screens'

SplashScreen.preventAutoHideAsync()

export default function App() {
  const [isReady, setReady] = useReducer(() => true, false)

  useEffect(() => {
    const init = async () => {
      try {
        await i18nReady
        // rehydrate the query cache first, then let auth decide whether to keep
        // or clear it (clears when nobody / a different user is signed in).
        await api.rehydrate()
        await initAuth()
      } catch (error) {
        console.warn(error)
      } finally {
        setReady()
      }
    }

    init()
  }, [])

  useEffect(() => {
    if (!isReady) {
      return
    }

    SplashScreen.hideAsync()
    return api.persistSubscribe()
  }, [isReady])

  if (!isReady) {
    return null
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <RootSiblingParent>
              <StatusBar style='auto' />
              <NavigationContainer>
                <Screens />
              </NavigationContainer>
            </RootSiblingParent>
          </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
