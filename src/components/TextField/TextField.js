import { forwardRef } from 'react'
import { TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import Text from 'components/Text'

const TextField = forwardRef(
  (
    { label, error, helperText, containerStyle, style, ...inputProps },
    ref,
  ) => {
    const { theme } = useUnistyles()
    const message = error || helperText

    return (
      <View style={[styles.container, containerStyle]}>
        {!!label && (
          <Text variant='label' muted style={styles.label}>
            {label}
          </Text>
        )}

        <TextInput
          ref={ref}
          allowFontScaling={false}
          placeholderTextColor={theme.$colors.textMuted}
          style={[styles.input, error && styles.inputError, style]}
          {...inputProps}
        />

        {!!message && (
          <Text
            variant='caption'
            color={error ? theme.$colors.danger : theme.$colors.textMuted}
            style={styles.message}
          >
            {message}
          </Text>
        )}
      </View>
    )
  },
)

TextField.displayName = 'TextField'

export default TextField

const styles = StyleSheet.create(theme => ({
  container: {
    alignSelf: 'stretch',
    gap: 6,
  },
  label: {
    marginLeft: 2,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: theme.$colors.border,
    borderRadius: theme.$radii * 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.$colors.text,
    backgroundColor: theme.$colors.background,
  },
  inputError: {
    borderColor: theme.$colors.danger,
  },
  message: {
    marginLeft: 2,
  },
}))
