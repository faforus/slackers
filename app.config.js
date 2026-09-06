import dotenv from 'dotenv'
dotenv.config({ quiet: true })

const buildOnWindowsFixNinjaPath = process.env.BUILD_ON_WINDOWS_FIX_NINJA_PATH
const buildOnWindowsFix =
  !!buildOnWindowsFixNinjaPath && process.env.BUILD_ON_WINDOWS_FIX === 'true'

const hasBuildOnWindowsFixPlugin = (plugins = []) =>
  plugins.some(plugin =>
    Array.isArray(plugin)
      ? plugin[0] === './plugins/withBuildOnWindowsFix.js'
      : plugin === './plugins/withBuildOnWindowsFix.js',
  )

export default ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins || []),
    ...(buildOnWindowsFix && !hasBuildOnWindowsFixPlugin(config.plugins)
      ? [
          [
            './plugins/withBuildOnWindowsFix.js',
            { ninjaPath: buildOnWindowsFixNinjaPath },
          ],
        ]
      : []),
  ],
})
