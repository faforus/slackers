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
import { i18nReady } from 'lib/i18n'
import Screens from './views/Screens'

SplashScreen.preventAutoHideAsync()

export default function App() {
  const [isReady, setReady] = useReducer(() => true, false)

  useEffect(() => {
    const init = async () => {
      try {
        await Promise.all([i18nReady, api.rehydrate()])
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
