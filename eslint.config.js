// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/**'],
    settings: {
      'import/resolver': {
        node: {
          paths: ['src'],
          extensions: ['.js', '.jsx', '.ts', '.tsx'],
        },
      },
    },
    rules: {
      semi: 'off',
      'comma-dangle': 'off',
      'prettier/prettier': 'off',
      'no-shadow': 'off',
      'jsx-quotes': 'off',
      'consistent-this': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/no-unstable-nested-components': 'off',
      eqeqeq: 'off',
    },
  },
])
