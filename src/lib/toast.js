import { Text, View } from 'react-native'
import RootSiblings from 'react-native-root-siblings'

import { t } from 'lib/i18n'

const DEFAULT_DURATION = 3000

const show = (message, { duration = DEFAULT_DURATION } = {}) => {
  const sibling = new RootSiblings(
    (
      <View
        pointerEvents='none'
        style={{
          position: 'absolute',
          top: 64,
          left: 16,
          right: 16,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            maxWidth: '100%',
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderRadius: 14,
            backgroundColor: '#1a171a',
          }}
        >
          <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '600' }}>
            {message}
          </Text>
        </View>
      </View>
    ),
  )

  setTimeout(() => sibling.destroy(), duration)

  return sibling
}

export const showToast = show

export const showWarningToast = (message, options) => show(message, options)

export const showRequestErrorToast = (error, fallbackKey = 'toast.loadFailed') =>
  show(error?.response?.data?.detail || t(fallbackKey))

export default show
