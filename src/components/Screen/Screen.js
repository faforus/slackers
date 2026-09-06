import { ScrollView, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

// App-wide page frame: safe-area aware, themed background, optional scrolling
// (keyboard-aware when it scrolls).
const Screen = ({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom'],
  contentContainerStyle,
  style,
}) => {
  const body = [padded && styles.padded, contentContainerStyle]

  return (
    <SafeAreaView edges={edges} style={[styles.safe, style]}>
      {scroll ? (
        <KeyboardAwareScrollView
          bottomOffset={24}
          keyboardShouldPersistTaps='handled'
          contentContainerStyle={[styles.grow, body]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[styles.flex, body]}>{children}</View>
      )}
    </SafeAreaView>
  )
}

export default Screen

// A plain non-keyboard scroll, handy for list-ish screens.
export const ScreenScroll = ScrollView

const styles = StyleSheet.create(theme => ({
  safe: {
    flex: 1,
    backgroundColor: theme.$colors.background,
  },
  flex: {
    flex: 1,
  },
  grow: {
    flexGrow: 1,
  },
  padded: {
    padding: theme.$space,
  },
}))
