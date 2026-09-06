module.exports = function (api) {
  api.cache(true)

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Unistyles v3 requires its Babel plugin. exent omits it (accepting the
      // no-plugin tradeoff); this project follows the official v3 setup.
      ['react-native-unistyles/plugin', { root: 'src' }],
      // Reanimated 4 / Worklets: babel-preset-expo (SDK 57) auto-adds
      // `react-native-worklets/plugin` when the package is installed, so we no
      // longer list `react-native-reanimated/plugin` here.
    ],
  }
}
