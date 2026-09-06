/* eslint-env node */
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

const projectRoot = __dirname

// Absolute imports from `src/` (`import x from 'lib/foo'`, `import 'configs/theme'`).
// `jsconfig.json` `baseUrl` covers editors and type-checking; here we make Metro
// resolve the same way by treating `src` as an extra module root.
config.resolver = config.resolver || {}
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(projectRoot, 'src'),
]
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  src: path.resolve(projectRoot, 'src'),
}

module.exports = config
