import { ActivityIndicator, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

const Loading = ({ style }) => {
  const { theme } = useUnistyles()

  return (
    <View style={[styles.center, style]}>
      <ActivityIndicator color={theme.$colors.brand} />
    </View>
  )
}

export default Loading

const styles = StyleSheet.create(theme => ({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.$colors.background,
  },
}))
