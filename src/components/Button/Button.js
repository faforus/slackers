import { ActivityIndicator, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import Text from 'components/Text'

// variant: 'primary' | 'subtle' | 'danger' | 'ghost'
const Button = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
}) => {
  const { theme } = useUnistyles()
  const isDisabled = disabled || loading

  const palette = {
    primary: { bg: theme.$colors.brand, fg: theme.$colors.white },
    subtle: { bg: theme.$colors.surface, fg: theme.$colors.text },
    danger: { bg: theme.$colors.danger, fg: theme.$colors.white },
    ghost: { bg: 'transparent', fg: theme.$colors.brand },
  }[variant]

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        { backgroundColor: palette.bg },
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} size='small' />
      ) : (
        <View style={styles.content}>
          {!!icon && (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 15 : 17}
              color={palette.fg}
            />
          )}
          <Text
            weight='700'
            color={palette.fg}
            style={size === 'sm' ? styles.labelSm : styles.label}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

export default Button

const styles = StyleSheet.create(theme => ({
  base: {
    borderRadius: theme.$radii * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: {
    minHeight: 36,
    paddingHorizontal: 14,
  },
  md: {
    minHeight: 50,
    paddingHorizontal: 18,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 16,
  },
  labelSm: {
    fontSize: 13,
  },
}))
