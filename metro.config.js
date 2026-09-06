/* eslint-env node */
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

const projectRoot = __dirname

// Add src as a root for module resolution. Absolute imports like
// `import x from 'lib/foo'` resolve via jsconfig.json `baseUrl` (Expo's
// built-in tsconfig-paths support); this alias covers `src/...` style too.
config.resolver = config.resolver || {}
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  src: path.resolve(projectRoot, 'src'),
}

module.exports = config
