import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import Button from 'components/Button'
import Text from 'components/Text'

const EmptyState = ({ icon = 'sparkles-outline', title, message, action }) => {
  const { theme } = useUnistyles()

  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={40} color={theme.$colors.textMuted} />
      <Text variant='heading' center>
        {title}
      </Text>
      {!!message && (
        <Text muted center>
          {message}
        </Text>
      )}
      {!!action && (
        <Button
          title={action.title}
          onPress={action.onPress}
          icon={action.icon}
          fullWidth={false}
          style={styles.action}
        />
      )}
    </View>
  )
}

export default EmptyState

const styles = StyleSheet.create(theme => ({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: theme.$space * 1.5,
  },
  action: {
    marginTop: 8,
  },
}))
