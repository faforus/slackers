import { Text as RNText } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

// Thin wrapper: sane default colour + no OS font scaling, plus a few tone/size
// shortcuts so screens don't each re-declare the same styles.
const Text = ({
  children,
  variant = 'body',
  muted = false,
  color,
  center = false,
  weight,
  style,
  ...rest
}) => (
  <RNText
    allowFontScaling={false}
    style={[
      styles.base,
      styles[variant],
      muted && styles.muted,
      center && styles.center,
      weight && { fontWeight: weight },
      color && { color },
      style,
    ]}
    {...rest}
  >
    {children}
  </RNText>
)

export default Text

const styles = StyleSheet.create(theme => ({
  base: {
    color: theme.$colors.text,
  },
  muted: {
    color: theme.$colors.textMuted,
  },
  center: {
    textAlign: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heading: {
    fontSize: 19,
    fontWeight: '700',
  },
  body: {
    fontSize: 15,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  caption: {
    fontSize: 12,
  },
}))
