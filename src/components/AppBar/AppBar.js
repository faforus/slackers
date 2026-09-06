import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import Text from 'components/Text'
import { hitSlops } from 'configs/theme'

const AppBar = ({ title, subtitle, onBack, right }) => {
  const { theme } = useUnistyles()

  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {!!onBack && (
          <Pressable onPress={onBack} hitSlop={hitSlops[1]}>
            <Ionicons
              name='chevron-back'
              size={26}
              color={theme.$colors.text}
            />
          </Pressable>
        )}
      </View>

      <View style={styles.titleWrap}>
        <Text variant='heading' numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text variant='caption' muted numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  )
}

export default AppBar

const styles = StyleSheet.create(theme => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.$space * 0.75,
    paddingVertical: theme.$space * 0.5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.$colors.border,
    backgroundColor: theme.$colors.background,
  },
  side: {
    minWidth: 40,
    justifyContent: 'center',
  },
  right: {
    alignItems: 'flex-end',
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
  },
}))
