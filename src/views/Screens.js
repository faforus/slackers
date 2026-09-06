import { createNativeStackNavigator } from '@react-navigation/native-stack'

import Loading from 'components/Loading'
import { useAuthStatus } from 'api/auth'
import { usePushRegistration } from 'lib/notifications'
import Login from './Login'
import Dashboard from './Dashboard'
import CreateGroup from './CreateGroup'
import Group from './Group'
import GroupMembers from './GroupMembers'
import TaskDetail from './TaskDetail'

const Stack = createNativeStackNavigator()

// Registers this device's Expo push token once the user is signed in.
function PushRegistrar() {
  usePushRegistration()
  return null
}

export default function Screens() {
  const status = useAuthStatus()

  if (status === 'loading') {
    return <Loading />
  }

  if (status !== 'signedIn') {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name='Login' component={Login} />
      </Stack.Navigator>
    )
  }

  return (
    <>
      <PushRegistrar />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name='Dashboard' component={Dashboard} />
        <Stack.Screen name='Group' component={Group} />
        <Stack.Screen name='GroupMembers' component={GroupMembers} />
        <Stack.Screen
          name='CreateGroup'
          component={CreateGroup}
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen
          name='TaskDetail'
          component={TaskDetail}
          options={{ presentation: 'modal' }}
        />
      </Stack.Navigator>
    </>
  )
}
