const withAppBuildGradle = require("expo/config-plugins").withAppBuildGradle;

const getExternalNativeBuildCode = (pathToNinjaExe) => `
        externalNativeBuild {
            cmake {
                arguments "-DCMAKE_MAKE_PROGRAM=${pathToNinjaExe}", "-DCMAKE_OBJECT_PATH_MAX=1024"
            }
        }
`;

const withBuildOnWindowsFix = (config, props) => {
  return withAppBuildGradle(config, (config) => {
    if (!props.ninjaPath) {
      console.warn(
        "withBuildOnWindowsFix: No ninjaPath provided. Skipping Windows build fix.",
      );

      return config;
    }

    config.modResults.contents = applyPlugin(
      config.modResults.contents,
      props.ninjaPath,
    );

    return config;
  });
};

module.exports = withBuildOnWindowsFix;

function applyPlugin(contents, ninjaPath) {
  // Generate the new externalNativeBuild block
  const externalNativeBuildBlock = getExternalNativeBuildCode(ninjaPath);

  // Pattern to find defaultConfig block with non-greedy matching
  const defaultConfigPattern = /defaultConfig\s*{[^{}]*({[^{}]*}[^{}]*)*}/g;

  // Check if defaultConfig exists
  const defaultConfigMatch = contents.match(defaultConfigPattern);
  if (!defaultConfigMatch) {
    console.warn("defaultConfig block not found in build.gradle");
    return contents;
  }

  const defaultConfigBlock = defaultConfigMatch[0];

  // Check if externalNativeBuild exists in defaultConfig
  const hasExternalNativeBuild = /externalNativeBuild\s*{/.test(
    defaultConfigBlock,
  );

  if (hasExternalNativeBuild) {
    // Use a more precise pattern that doesn't capture extra braces
    const updatedDefaultConfig = defaultConfigBlock.replace(
      /(externalNativeBuild\s*{[^{}]*({[^{}]*}[^{}]*)*})/g,
      externalNativeBuildBlock.trim(),
    );
    return contents.replace(defaultConfigBlock, updatedDefaultConfig);
  } else {
    // Add externalNativeBuild before the closing brace of defaultConfig
    const updatedDefaultConfig = defaultConfigBlock.replace(
      /(\s*)}$/,
      `$1    ${externalNativeBuildBlock.trim()}\n$1}`,
    );
    return contents.replace(defaultConfigBlock, updatedDefaultConfig);
  }
}
