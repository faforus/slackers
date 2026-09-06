import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { t } from 'lib/i18n'

export default function Home() {
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Text style={styles.title}>{t('home.title')}</Text>
      <Text style={styles.subtitle}>{t('home.subtitle')}</Text>
    </View>
  )
}

const styles = StyleSheet.create(theme => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.$colors.background,
    gap: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.$colors.text,
  },
  subtitle: {
    fontSize: 15,
    color: theme.$colors.textMuted,
  },
}))
