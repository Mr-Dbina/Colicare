const { withGradleProperties } = require('expo/config-plugins');

// Expo defaults CMake's object path limit to 1024 for Ninja 1.12+, but the Android SDK's
// default CMake 3.22.1 ships Ninja 1.10, which fails on Windows paths over 260 characters.
// Setting 0 restores CMake's platform default (250 on Windows) so long paths are hashed.
module.exports = function withCmakeObjectPathMax(config) {
  return withGradleProperties(config, (config) => {
    const key = 'expo.android.cmakeObjectPathMax';
    config.modResults = config.modResults.filter(
      (item) => item.type !== 'property' || item.key !== key
    );
    config.modResults.push({ type: 'property', key, value: '0' });
    return config;
  });
};
