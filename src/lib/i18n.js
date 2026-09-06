import 'intl-pluralrules'
import i18next from 'i18next'

import pl from 'locales/pl'
import en from 'locales/en'

const resources = {
  pl: { translation: pl },
  en: { translation: en },
}

export const normalizeLanguage = language => {
  const normalized = String(language || '').toLowerCase()

  return normalized === 'pl' || normalized.startsWith('pl-') ? 'pl' : 'en'
}

export const i18nReady = (async () => {
  await i18next.init({
    lng: 'en',
    fallbackLng: 'en',
    compatibilityJSON: 'v4',
    resources,
    interpolation: {
      escapeValue: false,
    },
  })
})()

export const setLanguage = async language => {
  await i18next.changeLanguage(normalizeLanguage(language))
  return true
}

export const getLanguage = () => normalizeLanguage(i18next.language || 'en')

export const detectDeviceLanguage = () => {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale || ''
    return normalizeLanguage(locale)
  } catch {
    return 'en'
  }
}

export const t = (key, options) => i18next.t(key, options)

export default i18next
