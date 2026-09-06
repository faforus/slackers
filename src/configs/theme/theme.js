import { StyleSheet } from 'react-native-unistyles'
import { Dimensions } from 'react-native'

const { width: windowWidth, height: windowHeight } = Dimensions.get('window')
const smallerSize = Math.min(windowWidth, windowHeight)

const MULTI = 0.5 + (smallerSize / 1000) * 1.1
export const space = MULTI * 20

const makeHitSlop = value => ({
  top: value,
  bottom: value,
  right: value,
  left: value,
})

export const hitSlops = {
  0.5: makeHitSlop(space * 0.5),
  0.75: makeHitSlop(space * 0.75),
  1: makeHitSlop(space * 1),
  2: makeHitSlop(space * 2),
}

const LIGHT_THEME_COLORS = {
  brand: '#5b3fd6',
  background: '#ffffff',
  surface: '#f4f4f5',
  text: '#1a171a',
  textMuted: '#6b7280',
  border: '#e4e4e7',
  danger: '#dc2626',
  success: '#16a34a',
  white: '#ffffff',
  black: '#000000',
}

const DARK_THEME_COLORS = {
  brand: '#8b3ef8',
  background: '#1a171a',
  surface: '#26232620',
  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  border: '#3f3f46',
  danger: '#f87171',
  success: '#4ade80',
  white: '#ffffff',
  black: '#000000',
}

export const OTHER = {
  $MULTI: MULTI,
  $space: space,
  $radii: 5,
}

export const lightTheme = {
  name: 'light',
  theme: 'light',
  $colors: LIGHT_THEME_COLORS,
  ...OTHER,
}

export const darkTheme = {
  name: 'dark',
  theme: 'dark',
  $colors: DARK_THEME_COLORS,
  ...OTHER,
}

const appThemes = {
  light: lightTheme,
  dark: darkTheme,
}

const settings = {
  initialTheme: 'light',
}

StyleSheet.configure({
  themes: appThemes,
  settings,
})
